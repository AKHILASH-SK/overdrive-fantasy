const POINTS = {
  RUN: 1,
  FOUR_BONUS: 1,
  SIX_BONUS: 2,
  FIFTY: 8,
  HUNDRED: 16,
  DUCK: -2,
  WICKET: 25,
  MAIDEN: 8,
  CATCH: 8,
  STUMPING: 12,
  RUN_OUT: 10,
};

function calculatePlayerPoints(stat) {
  let points = 0;

  points += stat.runs * POINTS.RUN;
  points += stat.fours * POINTS.FOUR_BONUS;
  points += stat.sixes * POINTS.SIX_BONUS;

  if (stat.runs >= 100) {
    points += POINTS.HUNDRED;
  } else if (stat.runs >= 50) {
    points += POINTS.FIFTY;
  }

  if (stat.out && stat.runs === 0) {
    points += POINTS.DUCK;
  }

  points += stat.wickets * POINTS.WICKET;
  points += stat.maidens * POINTS.MAIDEN;
  points += stat.catches * POINTS.CATCH;
  points += stat.stumpings * POINTS.STUMPING;
  points += stat.runOuts * POINTS.RUN_OUT;

  return points;
}

module.exports = { POINTS, calculatePlayerPoints };
