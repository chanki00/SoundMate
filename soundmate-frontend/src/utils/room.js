export function mapRoomNumberToRoomId(roomNumber) {
  if (!roomNumber) return null;

  const numeric = parseInt(String(roomNumber).trim(), 10);
  if (Number.isNaN(numeric)) {
    return null;
  }

  const floor = Math.floor(numeric / 100);
  const unit = numeric % 100;

  if (floor < 1 || unit < 1 || unit > 6) {
    return null;
  }

  return (floor - 1) * 6 + unit;
}

export function getRoomDisplayLabel(unitInfo) {
  if (!unitInfo) return '세대 미등록';
  const roomNumber = unitInfo.unit ?? unitInfo.roomNumber ?? unitInfo.room_number;
  if (roomNumber) {
    return `${roomNumber}호`;
  }
  if (unitInfo.roomId) {
    return `${unitInfo.roomId}호`;
  }
  return '세대 미등록';
}

