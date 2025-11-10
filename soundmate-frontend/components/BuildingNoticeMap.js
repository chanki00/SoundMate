// components/BuildingNoticeMap.js
import React, { useMemo } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Rect, Text as SvgText, Line, Path, Circle } from 'react-native-svg';

/** 둥근 사각형 + 꼬리 말풍선 Path */
function bubblePath(x, y, w, h, radius = 10, tail = { dx: 12, dy: 10, side: 'right' }) {
  const r = Math.min(radius, w / 2, h / 2);
  const L = x, T = y, R = x + w, B = y + h;
  const tailX = tail.side === 'right' ? R : L;
  const dir = tail.side === 'right' ? 1 : -1;

  return `
    M ${L + r} ${T}
    H ${R - r}
    A ${r} ${r} 0 0 1 ${R} ${T + r}
    V ${B - r}
    A ${r} ${r} 0 0 1 ${R - r} ${B}
    H ${L + r}
    A ${r} ${r} 0 0 1 ${L} ${B - r}
    V ${T + r}
    A ${r} ${r} 0 0 1 ${L + r} ${T}
    Z
    M ${tailX} ${y + h/2}
    l ${dir * tail.dx} ${tail.dy}
    l ${-dir * tail.dx} ${-tail.dy * 2}
    Z
  `;
}

/**
 * props:
 * - floors, unitsPerFloor
 * - notices: [{ floor(1~floors), unitIndex(0~unitsPerFloor-1), roomLabel, content, ... }]
 * - myLinearId?: number (예: 102호=2)   ← 내 집 표시용
 * - onPressUnit?(floor, unitIndex)
 * - onPressNotice?(notice)
 */
export default function BuildingNoticeMap({
  floors = 3,
  unitsPerFloor = 6,
  notices = [],
  myLinearId,                // ✅ 내 집
  onPressUnit,
  onPressNotice,
}) {
  const { width } = useWindowDimensions();

  // 치수
  const PADDING = 16;
  const GAP = 8;
  const CANVAS_W = width - PADDING * 2;
  const CELL_W = (CANVAS_W - GAP * (unitsPerFloor - 1)) / Math.max(1, unitsPerFloor);
  const CELL_H = Math.min(68, CELL_W * 0.62);
  const CANVAS_H = PADDING * 2 + floors * CELL_H + (floors - 1) * GAP + 64;

  // 칸별 공지 묶기 (키는 "floor-unitIndex")
  const noticeByKey = useMemo(() => {
    const m = {};
    notices.forEach(n => {
      const k = `${n.floor}-${n.unitIndex}`;
      (m[k] ||= []).push(n);
    });
    return m;
  }, [notices]);

  // 내 집 좌표(옵션)
  const myFloor = myLinearId ? Math.floor((myLinearId - 1) / unitsPerFloor) + 1 : undefined;
  const myUnitIndex = myLinearId ? (myLinearId - 1) % unitsPerFloor : undefined;

  const wrap = (s = '', max = 18) => (s.length > max ? s.slice(0, max) + '…' : s);
  const BUBBLE_W = Math.min(240, Math.max(160, CELL_W * 2.8));
  const BUBBLE_H = 38;

  return (
    <View style={styles.wrap}>
      <Svg width={CANVAS_W} height={CANVAS_H}>
        {/* 층 가로 라인 (아래=1층) */}
        {Array.from({ length: floors }).map((_, displayRow) => {
          const y = PADDING + (floors - 1 - displayRow) * (CELL_H + GAP); // 위로 갈수록 큰 y
          return (
            <Line
              key={`row-${displayRow}`}
              x1={0}
              y1={y + CELL_H + 0.5}
              x2={CANVAS_W}
              y2={y + CELL_H + 0.5}
              stroke="#EAEAEA"
              strokeWidth={1}
            />
          );
        })}

        {/* 세대 칸 (아래=1층) */}
        {Array.from({ length: floors }).map((_, displayRow) => {
          const floorNumber = displayRow + 1; // 1,2,3층...
          const baseY = PADDING + (floors - floorNumber) * (CELL_H + GAP); // 1층이 맨 아래
          return Array.from({ length: unitsPerFloor }).map((_, j) => {
            const baseX = j * (CELL_W + GAP);
            const key = `${floorNumber}-${j}`;
            const hasNotice = !!noticeByKey[key];
            const isMyHome = myFloor === floorNumber && myUnitIndex === j;

            // 시각 스타일
            const fill = isMyHome ? '#EDE9FF' : hasNotice ? '#FFF6F0' : '#F7F7F7';
            const stroke = isMyHome ? '#5A45FF' : hasNotice ? '#F77735' : '#E0E0E0';
            const strokeWidth = isMyHome ? 2 : hasNotice ? 1.5 : 1;

            return (
              <React.Fragment key={`cell-${floorNumber}-${j}`}>
                <Rect
                  x={PADDING + baseX}
                  y={baseY}
                  width={CELL_W}
                  height={CELL_H}
                  rx={10}
                  ry={10}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  onPress={() => onPressUnit?.(floorNumber, j)}
                />
                {/* 좌상단 작은 배지(내 집) */}
                {isMyHome && (
                  <>
                    <Circle cx={PADDING + baseX + 10} cy={baseY + 10} r={5} fill="#5A45FF" />
                    <SvgText
                      x={PADDING + baseX + 18}
                      y={baseY + 14}
                      fontSize={10}
                      fill="#5A45FF"
                    >
                      내 집
                    </SvgText>
                  </>
                )}
                <SvgText
                  x={PADDING + baseX + CELL_W / 2}
                  y={baseY + CELL_H / 2 + 4}
                  fontSize={14}
                  fill="#242424"
                  textAnchor="middle"
                >
                  {`${floorNumber}층 ${j + 1}호`}
                </SvgText>
              </React.Fragment>
            );
          });
        })}

        {/* 말풍선 (칸 오른쪽에 배치) */}
        {Object.entries(noticeByKey).map(([k, arr]) => {
          const [floorStr, unitStr] = k.split('-');
          const floor = parseInt(floorStr, 10);
          const unitIndex = parseInt(unitStr, 10);

          const cellX = PADDING + unitIndex * (CELL_W + GAP);
          const cellY = PADDING + (floors - floor) * (CELL_H + GAP);
          const x = cellX + CELL_W + 8;
          const baseY = cellY + CELL_H / 2 - BUBBLE_H / 2;

          return arr.slice(0, 3).map((n, i) => {
            const by = baseY - i * (BUBBLE_H + 6);
            const side = x + BUBBLE_W > CANVAS_W ? 'left' : 'right';
            const bx = side === 'right' ? x : x - (BUBBLE_W + CELL_W + 8);
            const path = bubblePath(bx, by, BUBBLE_W, BUBBLE_H, 10, { dx: 10, dy: 8, side });

            return (
              <React.Fragment key={`bubble-${k}-${i}`}>
                <Path
                  d={path}
                  fill="#FFFFFF"
                  stroke="#DADADA"
                  strokeWidth={1}
                  onPress={() => onPressNotice?.(n)}
                />
                <SvgText x={bx + 12} y={by + 24} fontSize={13} fill="#242424">
                  {`${n.roomLabel ?? `${floor}층 ${unitIndex + 1}호`}  ${wrap(n.content, 16)}`}
                </SvgText>
              </React.Fragment>
            );
          });
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
});
