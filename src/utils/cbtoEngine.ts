export interface ComparatorInsert {
  name: string;
  nominalCaliberIn: number;
  insertDiameterIn: number;
}

export const STANDARD_COMPARATOR_INSERTS: ComparatorInsert[] = [
  { name: '.17 Cal (0.170")', nominalCaliberIn: 0.172, insertDiameterIn: 0.17 },
  { name: '.20 Cal (0.200")', nominalCaliberIn: 0.204, insertDiameterIn: 0.2 },
  { name: '.22 Cal (0.218")', nominalCaliberIn: 0.224, insertDiameterIn: 0.218 },
  { name: '6mm (0.237")', nominalCaliberIn: 0.243, insertDiameterIn: 0.237 },
  { name: '.25 Cal (0.250")', nominalCaliberIn: 0.257, insertDiameterIn: 0.25 },
  { name: '6.5mm (0.257")', nominalCaliberIn: 0.264, insertDiameterIn: 0.257 },
  { name: '.270 Cal (0.270")', nominalCaliberIn: 0.277, insertDiameterIn: 0.27 },
  { name: '7mm (0.280")', nominalCaliberIn: 0.284, insertDiameterIn: 0.28 },
  { name: '.30 Cal (0.300")', nominalCaliberIn: 0.308, insertDiameterIn: 0.3 },
  { name: '.338 Cal (0.330")', nominalCaliberIn: 0.338, insertDiameterIn: 0.33 },
  { name: '.375 Cal (0.365")', nominalCaliberIn: 0.375, insertDiameterIn: 0.365 },
  { name: '.416 Cal (0.408")', nominalCaliberIn: 0.416, insertDiameterIn: 0.408 },
  { name: '.458 Cal (0.450")', nominalCaliberIn: 0.458, insertDiameterIn: 0.45 },
  { name: '.50 BMG (0.490")', nominalCaliberIn: 0.51, insertDiameterIn: 0.49 },
];

export interface CBTOInput {
  caseLengthInches: number;
  bulletLengthInches: number;
  bulletDiameterInches: number;
  seatingDepthInches: number;
  defaultSeatingDepthInches?: number;
  comparatorInsertDiameterInches?: number;
  measuredCbtoTouchingLandsInches?: number;
  roundCountFired?: number;
  peakPressurePsi?: number;
  heatOfExplosionJPerG?: number;
}

export interface CBTOResult {
  calculatedCoalInches: number;
  calculatedCbtoInches: number;
  bulletBaseToOgiveInches: number;
  comparatorDiameterInches: number;
  jumpToLandsInches: number;
  jumpStatus: 'jammed' | 'touching' | 'hybrid_tight' | 'standard_jump' | 'long_freebore';
  jumpStatusDescription: string;
  estimatedThroatErosionInches: number;
  currentErodedLandsCbtoInches: number;
}

export function calculateCBTO(input: CBTOInput): CBTOResult {
  const {
    caseLengthInches,
    bulletLengthInches,
    bulletDiameterInches,
    seatingDepthInches,
    defaultSeatingDepthInches,
    comparatorInsertDiameterInches,
    measuredCbtoTouchingLandsInches,
    roundCountFired = 0,
    peakPressurePsi = 55000,
    heatOfExplosionJPerG = 4000,
  } = input;

  const safeDia = Math.max(0.1, Number.isFinite(bulletDiameterInches) ? bulletDiameterInches : 0.308);
  const safeBulletLen = Math.max(0.2, Number.isFinite(bulletLengthInches) ? bulletLengthInches : 1.0);
  const safeCaseLen = Math.max(0.3, Number.isFinite(caseLengthInches) ? caseLengthInches : 2.0);
  const safeSeat = Math.max(0, Number.isFinite(seatingDepthInches) ? seatingDepthInches : 0.25);

  const defaultInsert = STANDARD_COMPARATOR_INSERTS.reduce((prev, curr) => {
    return Math.abs(curr.nominalCaliberIn - safeDia) < Math.abs(prev.nominalCaliberIn - safeDia)
      ? curr
      : prev;
  }, STANDARD_COMPARATOR_INSERTS[0]);

  const compDia =
    comparatorInsertDiameterInches && comparatorInsertDiameterInches > 0
      ? comparatorInsertDiameterInches
      : defaultInsert.insertDiameterIn;

  const noseLength = safeBulletLen * 0.55;
  const diaRatio = Math.max(0.1, Math.min(1.0, compDia / safeDia));
  const ogiveSetback = noseLength * (1.0 - Math.sqrt(Math.max(0, 1.0 - diaRatio * diaRatio)));
  const bulletBaseToOgive = Math.max(0.1, safeBulletLen - ogiveSetback);

  const calculatedCoalInches = safeCaseLen + safeBulletLen - safeSeat;
  const calculatedCbtoInches = safeCaseLen + bulletBaseToOgive - safeSeat;

  const erosionRatePer100 = 0.0018 * (peakPressurePsi / 60000) * (heatOfExplosionJPerG / 4000);
  const estimatedThroatErosionInches = (Math.max(0, roundCountFired) / 100) * erosionRatePer100;

  // Anchor estimated chamber lands datum to default seating depth (+0.020" jump) so changing seating depth updates jump
  const referenceSeat =
    defaultSeatingDepthInches !== undefined && Number.isFinite(defaultSeatingDepthInches)
      ? defaultSeatingDepthInches
      : safeSeat;
  const baselineCbto = safeCaseLen + bulletBaseToOgive - referenceSeat;
  const nominalLandsCbto =
    measuredCbtoTouchingLandsInches && measuredCbtoTouchingLandsInches > 0
      ? measuredCbtoTouchingLandsInches
      : baselineCbto + 0.02;
  const currentErodedLandsCbtoInches = nominalLandsCbto + estimatedThroatErosionInches;

  const jumpToLandsInches = currentErodedLandsCbtoInches - calculatedCbtoInches;

  let jumpStatus: CBTOResult['jumpStatus'] = 'standard_jump';
  let jumpStatusDescription = 'Standard target jump (0.015" - 0.040"). Reliable feeding and consistent pressures.';

  if (jumpToLandsInches < -0.002) {
    jumpStatus = 'jammed';
    jumpStatusDescription = `Jammed into lands by ${Math.abs(jumpToLandsInches).toFixed(3)}". Engraving resistance adds +100 to +180 bar initial pressure spike.`;
  } else if (Math.abs(jumpToLandsInches) <= 0.002) {
    jumpStatus = 'touching';
    jumpStatusDescription = 'Touching lands (0.000" jump). Zero free-flight transition; elevated engraving resistance.';
  } else if (jumpToLandsInches <= 0.015) {
    jumpStatus = 'hybrid_tight';
    jumpStatusDescription = 'Tight match jump (0.003" - 0.015"). Common for hybrid and VLD match bullets.';
  } else if (jumpToLandsInches > 0.04) {
    jumpStatus = 'long_freebore';
    jumpStatusDescription = 'Long jump (>0.040"). Common in magazine-limited chambers or long-freebore rifles.';
  }

  return {
    calculatedCoalInches,
    calculatedCbtoInches,
    bulletBaseToOgiveInches: bulletBaseToOgive,
    comparatorDiameterInches: compDia,
    jumpToLandsInches,
    jumpStatus,
    jumpStatusDescription,
    estimatedThroatErosionInches,
    currentErodedLandsCbtoInches,
  };
}
