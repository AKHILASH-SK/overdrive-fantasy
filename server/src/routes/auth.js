const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const requireAuth = require("../middleware/auth");
const sendAuthCookie = require("../utils/sendAuthCookie");

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toUserJSON(user) {
  return {
    id: user._id,
    email: user.email,
    username: user.username,
    coins: user.coins,
    lastDailyCoinClaimAt: user.lastDailyCoinClaimAt,
    bailoutClaimed: user.bailoutClaimed,
    profileCompleted: user.profileCompleted,
  };
}

router.post("/signup", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: "Enter a valid email address" });
    }
    if (!password || password.length < 8) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters" });
    }

    const normalizedEmail = email.toLowerCase().trim();
    let user = await User.findOne({ email: normalizedEmail });

    if (user && user.passwordHash) {
      return res
        .status(409)
        .json({ error: "An account with this email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    if (user) {
      user.passwordHash = passwordHash;
      await user.save();
    } else {
      user = await User.create({ email: normalizedEmail, passwordHash });
    }

    sendAuthCookie(res, user._id);
    res.status(201).json(toUserJSON(user));
  } catch (error) {
    res.status(500).json({ error: "Signup failed, please try again" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });

    if (!user || !user.passwordHash) {
      return res.status(401).json({
        error: user
          ? "This account uses Google sign-in, not a password"
          : "Incorrect email or password",
      });
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      return res.status(401).json({ error: "Incorrect email or password" });
    }

    sendAuthCookie(res, user._id);
    res.json(toUserJSON(user));
  } catch (error) {
    res.status(500).json({ error: "Login failed, please try again" });
  }
});

router.post("/google", async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ error: "Missing Google credential" });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const { sub: googleId, email } = payload;
    const normalizedEmail = email.toLowerCase().trim();

    let user = await User.findOne({ googleId });

    if (!user) {
      user = await User.findOne({ email: normalizedEmail });
      if (user) {
        user.googleId = googleId;
        await user.save();
      } else {
        user = await User.create({ email: normalizedEmail, googleId });
      }
    }

    sendAuthCookie(res, user._id);
    res.json(toUserJSON(user));
  } catch (error) {
    res.status(401).json({ error: "Google sign-in failed, please try again" });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.userId)) {
      return res.status(400).json({ error: "Invalid user ID" });
    }

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(toUserJSON(user));
  } catch (error) {
    res.status(500).json({ error: "Could not load user" });
  }
});

router.post("/coins/daily-claim", requireAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.userId)) {
      return res.status(400).json({ error: "Invalid user ID" });
    }

    const now = new Date();
    const utcDayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const user = await User.findOneAndUpdate(
      {
        _id: req.userId,
        coins: { $lt: 1000 },
        $or: [
          { lastDailyCoinClaimAt: null },
          { lastDailyCoinClaimAt: { $lt: utcDayStart } },
        ],
      },
      [
        {
          $set: {
            coins: {
              $min: [1000, { $add: [{ $ifNull: ["$coins", 0] }, 100] }],
            },
            lastDailyCoinClaimAt: now,
          },
        },
      ],
      { new: true }
    );
    if (!user) {
      return res.status(409).json({ error: "Daily coins already claimed or balance is at the cap" });
    }
    res.json(toUserJSON(user));
  } catch (error) {
    res.status(500).json({ error: "Could not claim daily coins" });
  }
});

router.post("/coins/bailout", requireAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.userId)) {
      return res.status(400).json({ error: "Invalid user ID" });
    }

    const user = await User.findOneAndUpdate(
      { _id: req.userId, coins: 0, bailoutClaimed: { $ne: true } },
      { $inc: { coins: 100 }, $set: { bailoutClaimed: true } },
      { new: true }
    );
    if (!user) {
      return res.status(409).json({ error: "Bailout is available once only when your balance is zero" });
    }
    res.json(toUserJSON(user));
  } catch (error) {
    res.status(500).json({ error: "Could not claim bailout coins" });
  }
});

router.post("/complete-profile", requireAuth, async (req, res) => {
  try {
    const { username } = req.body;

    if (!username || !/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      return res.status(400).json({
        error:
          "Username must be 3-20 characters: letters, numbers, underscores only",
      });
    }

    const existing = await User.findOne({ username });
    if (existing && String(existing._id) !== req.userId) {
      return res.status(409).json({ error: "That username is already taken" });
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      { username, profileCompleted: true },
      { new: true }
    );

    res.json(toUserJSON(user));
  } catch (error) {
    res.status(500).json({ error: "Could not update profile, please try again" });
  }
});

router.post("/logout", (req, res) => {
  sendAuthCookie.clearAuthCookie(res);
  res.json({ ok: true });
});

module.exports = router;
