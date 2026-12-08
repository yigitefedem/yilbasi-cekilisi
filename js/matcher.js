(function (global) {
  'use strict';

  function cryptoRandomInt(maxExclusive) {
    if (maxExclusive <= 1) return 0;
    if (global.crypto && typeof global.crypto.getRandomValues === 'function') {
      const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
      const buf = new Uint32Array(1);
      let val;
      do {
        global.crypto.getRandomValues(buf);
        val = buf[0];
      } while (val >= limit);
      return val % maxExclusive;
    }
    return Math.floor(Math.random() * maxExclusive);
  }

  function shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = cryptoRandomInt(i + 1);
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /**
   * Build allowed recipient index lists for each giver.
   * @param {Array<{id: string, name: string}>} participants
   * @param {Array<{fromId: string, toId: string, mutual?: boolean}>} exclusions
   */
  function buildAdjacency(participants, exclusions) {
    const n = participants.length;
    const idToIndex = new Map();
    participants.forEach((p, idx) => idToIndex.set(p.id, idx));

    const forbidden = Array.from({ length: n }, () => new Set());
    for (let i = 0; i < n; i++) {
      forbidden[i].add(i); // Nobody can draw themselves
    }

    (exclusions || []).forEach((rule) => {
      const a = idToIndex.get(rule.fromId);
      const b = idToIndex.get(rule.toId);
      if (a === undefined || b === undefined || a === b) return;
      forbidden[a].add(b);
      if (rule.mutual !== false) {
        forbidden[b].add(a);
      }
    });

    const allowed = Array.from({ length: n }, (_, i) => {
      const list = [];
      for (let j = 0; j < n; j++) {
        if (!forbidden[i].has(j)) list.push(j);
      }
      return list;
    });

    return allowed;
  }

  /**
   * Checks quick necessary conditions before running backtracking.
   */
  function quickFeasibilityCheck(participants, allowed) {
    const n = participants.length;
    const incomingCount = new Array(n).fill(0);

    for (let i = 0; i < n; i++) {
      if (allowed[i].length === 0) {
        return {
          ok: false,
          reason: `"${participants[i].name}" için yasaklı eşleşmeler nedeniyle hediye alabileceği kimse kalmadı.`,
        };
      }
      for (let k = 0; k < allowed[i].length; k++) {
        incomingCount[allowed[i][k]]++;
      }
    }

    for (let j = 0; j < n; j++) {
      if (incomingCount[j] === 0) {
        return {
          ok: false,
          reason: `"${participants[j].name}" kişisini çekebilecek kimse kalmadı. Lütfen yasaklı eşleşmeleri azaltın.`,
        };
      }
    }

    return { ok: true };
  }

  /**
   * Computes a cryptographically randomized valid draw respecting all exclusions.
   * Uses Minimum Remaining Values (MRV) backtracking with randomized tie-breaking
   * and randomized candidate ordering.
   *
   * @param {Array<{id: string, name: string}>} participants
   * @param {Array<{fromId: string, toId: string, mutual?: boolean}>} exclusions
   * @returns {{ ok: true, assignments: Array<{giver: object, receiver: object}> } | { ok: false, error: string }}
   */
  function generateDraw(participants, exclusions) {
    if (!Array.isArray(participants) || participants.length < 3) {
      return {
        ok: false,
        error: 'Gizli bir yılbaşı çekilişi için en az 3 katılımcı eklemelisiniz.',
      };
    }

    const n = participants.length;
    const allowed = buildAdjacency(participants, exclusions);
    const check = quickFeasibilityCheck(participants, allowed);
    if (!check.ok) {
      return { ok: false, error: check.reason };
    }

    // Randomized base order for tie-breaking among equally constrained givers
    const giverOrder = Array.from({ length: n }, (_, i) => i);
    shuffleInPlace(giverOrder);

    const assigned = new Array(n).fill(-1);
    const usedReceiver = new Array(n).fill(false);
    let steps = 0;
    const MAX_STEPS = 80000;

    function backtrack(assignedCount) {
      if (assignedCount === n) return true;
      if (++steps > MAX_STEPS) return false;

      // Pick unassigned giver with minimum remaining available recipients (MRV)
      let bestGiver = -1;
      let bestCandidates = null;
      let minCount = Infinity;

      for (let idx = 0; idx < n; idx++) {
        const g = giverOrder[idx];
        if (assigned[g] !== -1) continue;

        const candidates = [];
        const list = allowed[g];
        for (let k = 0; k < list.length; k++) {
          const r = list[k];
          if (!usedReceiver[r]) candidates.push(r);
        }

        if (candidates.length === 0) {
          return false; // Dead end, backtrack immediately
        }

        if (candidates.length < minCount) {
          minCount = candidates.length;
          bestGiver = g;
          bestCandidates = candidates;
          if (minCount === 1) break;
        }
      }

      shuffleInPlace(bestCandidates);

      for (let i = 0; i < bestCandidates.length; i++) {
        const candidate = bestCandidates[i];
        assigned[bestGiver] = candidate;
        usedReceiver[candidate] = true;

        if (backtrack(assignedCount + 1)) {
          return true;
        }

        assigned[bestGiver] = -1;
        usedReceiver[candidate] = false;
      }

      return false;
    }

    const solved = backtrack(0);
    if (!solved) {
      return {
        ok: false,
        error:
          'Mevcut yasaklı eşleşmelerle geçerli bir eşleştirme bulunamadı. Lütfen birkaç kısıtlamayı kaldırın veya yeni katılımcı ekleyin.',
      };
    }

    const assignments = participants.map((giver, idx) => ({
      giver,
      receiver: participants[assigned[idx]],
    }));

    return { ok: true, assignments };
  }

  /**
   * Quick check whether a valid draw exists with current participants & exclusions.
   */
  function canDraw(participants, exclusions) {
    return generateDraw(participants, exclusions);
  }

  const api = {
    generateDraw,
    canDraw,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.KuraMatcher = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
