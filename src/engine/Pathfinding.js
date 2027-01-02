// グリッド上のA*経路探索（地形の移動コスト・通行可否を考慮）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.Pathfinding = {
  /**
   * 始点(startCol, startRow)から終点(goalCol, goalRow)までの最短経路を返す
   * @param {Array<Array<object>>} grid - 地形オブジェクトの2次元配列 [row][col]
   * @param {number} startCol
   * @param {number} startRow
   * @param {number} goalCol
   * @param {number} goalRow
   * @param {boolean} isInfantry - 歩兵かどうか（山岳の通行可否に影響）
   * @returns {Array<{col: number, row: number}>|null}
   */
  findPath(grid, startCol, startRow, goalCol, goalRow, isInfantry, canCrossMountainVehicle, roughTerrainPenalty, options) {
    const rows = grid.length;
    const cols = grid[0].length;

    if (
      goalCol < 0 || goalCol >= cols ||
      goalRow < 0 || goalRow >= rows
    ) {
      return null;
    }

    const canPass = (c, r) => {
      const t = grid[r][c];
      return (isInfantry || canCrossMountainVehicle) ? t.passableInfantry : t.passableVehicle;
    };

    if (!canPass(goalCol, goalRow)) {
      return null;
    }

    const key = (c, r) => `${c},${r}`;
    const openSet = [{ col: startCol, row: startRow, g: 0, f: 0 }];
    const cameFrom = new Map();
    const gScore = new Map();
    const closedSet = new Set();

    gScore.set(key(startCol, startRow), 0);

    const dirs = [
      { dc: 1, dr: 0 },
      { dc: -1, dr: 0 },
      { dc: 0, dr: 1 },
      { dc: 0, dr: -1 },
    ];

    while (openSet.length > 0) {
      // f値が最小のノードを取り出す
      let bestIdx = 0;
      for (let i = 1; i < openSet.length; i++) {
        if (openSet[i].f < openSet[bestIdx].f) {
          bestIdx = i;
        }
      }
      const current = openSet.splice(bestIdx, 1)[0];
      const currKey = key(current.col, current.row);

      if (current.col === goalCol && current.row === goalRow) {
        // 経路を復元
        const path = [];
        let traceKey = currKey;
        let traceNode = { col: current.col, row: current.row };
        while (traceNode) {
          path.unshift(traceNode);
          traceNode = cameFrom.get(traceKey);
          traceKey = traceNode ? key(traceNode.col, traceNode.row) : null;
        }
        return path;
      }

      closedSet.add(currKey);

      for (const d of dirs) {
        const nc = current.col + d.dc;
        const nr = current.row + d.dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nKey = key(nc, nr);
        if (closedSet.has(nKey)) continue;
        if (!canPass(nc, nr)) continue;

        const terrain = grid[nr][nc];
        // 歩兵は不整地で鈍足化しない（道路1.12 / その他0.95）、重車両はroughTerrainPenaltyも考慮して舗装道路を優先
        const rPen = (!isInfantry && roughTerrainPenalty && roughTerrainPenalty < 1 && terrain.moveMult < 0.9) ? roughTerrainPenalty : 1.0;
        const effMoveMult = isInfantry
          ? (terrain.id === 'ROAD' ? 1.12 : 0.95)
          : Math.max(0.35, terrain.moveMult) * rPen;
        let moveCost = effMoveMult > 0 ? 1 / effMoveMult : 999;
        // 案A：歩兵・ステルス用の遮蔽物（森林・市街地）優先バイアス
        if (options && options.preferCover && (terrain.id === 'FOREST' || terrain.id === 'CITY')) {
          moveCost *= 0.62;
        }
        // 案B：交戦マスを迂回するための動的回避ペナルティ
        if (options && options.avoidTiles && options.avoidTiles.has(nKey)) {
          moveCost += (options.avoidPenalty || 4.5);
        }
        const tentativeG = current.g + moveCost;

        if (!gScore.has(nKey) || tentativeG < gScore.get(nKey)) {
          cameFrom.set(nKey, { col: current.col, row: current.row });
          gScore.set(nKey, tentativeG);
          // 許容的ヒューリスティック（最速地形倍率で割って過大評価を防止）
          const maxMult = isInfantry ? 1.12 : 1.45;
          const h = (Math.abs(goalCol - nc) + Math.abs(goalRow - nr)) / maxMult;
          const existing = openSet.find((n) => n.col === nc && n.row === nr);
          if (existing) {
            existing.g = tentativeG;
            existing.f = tentativeG + h;
          } else {
            openSet.push({ col: nc, row: nr, g: tentativeG, f: tentativeG + h });
          }
        }
      }
    }

    return null;
  },
};
