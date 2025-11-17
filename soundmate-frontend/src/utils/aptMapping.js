// src/utils/aptMapping.js
/**
 * 선형 번호(1..18) -> (층, unitIndex, roomLabel) 변환
 * 한 층 6세대 기준:
 * 1~6   = 1층(101~106)
 * 7~12  = 2층(201~206)
 * 13~18 = 3층(301~306)
 */
export function mapLinearId(linearId, unitsPerFloor = 6) {
  if (!Number.isFinite(linearId) || linearId <= 0) {
    return { floor: 0, unitIndex: 0, roomLabel: '전체 공지' };
  }
  const floor = Math.floor((linearId - 1) / unitsPerFloor) + 1; // 1,2,3층...
  const unitIndex = (linearId - 1) % unitsPerFloor;             // 0~5
  const unitNo = unitIndex + 1;                                  // 1~6
  const roomLabel = `${floor}${String(unitNo).padStart(2, '0')}호`;
  return { floor, unitIndex, roomLabel };
}

/** (층, unitIndex) -> 선형 번호 (필요 시 역변환) */
export function toLinearId(floor, unitIndex, unitsPerFloor = 6) {
  return (floor - 1) * unitsPerFloor + (unitIndex + 1);
}
