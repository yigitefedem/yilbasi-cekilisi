(function () {
  'use strict';

  const SESSION_KEY = 'yilbasi_kura_active_share_v1';
  const DEFAULT_EVENT_TITLE = '2027 Yılbaşı Çekilişi';

  // Application state
  const state = {
    participants: [], // { id: string, name: string }
    exclusions: [], // { id: string, fromId: string, toId: string, mutual: boolean }
    drawMode: 'standard', // 'standard' | 'chain'
    activeDraw: null, // { title: string, note: string, mode: string, links: [{ id, giverName, url, sent }] }
    activeReveal: null, // { giver, receiver, title, note } — receiver stays in closure until unsealed
  };

  let idCounter = 1;
  let toastTimer = null;

  // DOM References
  const el = {
    snowCanvas: document.getElementById('snowCanvas'),
    confettiCanvas: document.getElementById('confettiCanvas'),
    snowToggleBtn: document.getElementById('snowToggleBtn'),
    snowToggleLabel: document.getElementById('snowToggleLabel'),
    brandHomeLink: document.getElementById('brandHomeLink'),
    localFileBanner: document.getElementById('localFileBanner'),

    organizerView: document.getElementById('organizerView'),
    shareView: document.getElementById('shareView'),
    revealView: document.getElementById('revealView'),

    eventTitleInput: document.getElementById('eventTitleInput'),
    eventNoteInput: document.getElementById('eventNoteInput'),

    addParticipantForm: document.getElementById('addParticipantForm'),
    participantInput: document.getElementById('participantInput'),
    participantCountBadge: document.getElementById('participantCountBadge'),
    participantList: document.getElementById('participantList'),
    participantEmptyState: document.getElementById('participantEmptyState'),
    participantFeedback: document.getElementById('participantFeedback'),

    toggleBulkBtn: document.getElementById('toggleBulkBtn'),
    clearParticipantsBtn: document.getElementById('clearParticipantsBtn'),
    bulkPanel: document.getElementById('bulkPanel'),
    bulkTextarea: document.getElementById('bulkTextarea'),
    applyBulkBtn: document.getElementById('applyBulkBtn'),
    cancelBulkBtn: document.getElementById('cancelBulkBtn'),

    exclusionCountBadge: document.getElementById('exclusionCountBadge'),
    exclusionLockedHint: document.getElementById('exclusionLockedHint'),
    exclusionBuilder: document.getElementById('exclusionBuilder'),
    exclFromSelect: document.getElementById('exclFromSelect'),
    exclToSelect: document.getElementById('exclToSelect'),
    exclDirectionBtn: document.getElementById('exclDirectionBtn'),
    exclusionHelperText: document.getElementById('exclusionHelperText'),
    addExclusionBtn: document.getElementById('addExclusionBtn'),
    exclusionFeedback: document.getElementById('exclusionFeedback'),
    exclusionList: document.getElementById('exclusionList'),

    drawErrorBox: document.getElementById('drawErrorBox'),
    generateDrawBtn: document.getElementById('generateDrawBtn'),
    drawReadinessHint: document.getElementById('drawReadinessHint'),
    modeRadios: document.querySelectorAll('input[name="drawMode"]'),
    modeCards: document.querySelectorAll('[data-mode-card]'),

    shareHeading: document.getElementById('shareHeading'),
    shareModeBadge: document.getElementById('shareModeBadge'),
    shareChainTip: document.getElementById('shareChainTip'),
    shareProgressText: document.getElementById('shareProgressText'),
    shareMetaNote: document.getElementById('shareMetaNote'),
    shareProgressBar: document.getElementById('shareProgressBar'),
    shareLinksList: document.getElementById('shareLinksList'),
    backToEditBtn: document.getElementById('backToEditBtn'),
    redrawBtn: document.getElementById('redrawBtn'),

    envelopeSealed: document.getElementById('envelopeSealed'),
    envelopeRevealed: document.getElementById('envelopeRevealed'),
    envelopeError: document.getElementById('envelopeError'),
    envelopeErrorText: document.getElementById('envelopeErrorText'),

    revealEventBadge: document.getElementById('revealEventBadge'),
    revealGiverName: document.getElementById('revealGiverName'),
    revealGuardName: document.getElementById('revealGuardName'),
    waxSealBtn: document.getElementById('waxSealBtn'),

    revealedEventBadge: document.getElementById('revealedEventBadge'),
    revealedGiverName: document.getElementById('revealedGiverName'),
    revealedReceiverName: document.getElementById('revealedReceiverName'),
    revealedNoteBox: document.getElementById('revealedNoteBox'),
    revealedNoteText: document.getElementById('revealedNoteText'),
    hideSecretBtn: document.getElementById('hideSecretBtn'),
    createOwnDrawLink: document.getElementById('createOwnDrawLink'),
    errorHomeLink: document.getElementById('errorHomeLink'),

    toast: document.getElementById('toast'),
  };

  function nextId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${idCounter++}`;
  }

  function normalizeNameKey(name) {
    return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR');
  }

  function cleanDisplayName(name) {
    return name.trim().replace(/\s+/g, ' ');
  }

  function getInitials(name) {
    const parts = name.split(' ').filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 1).toLocaleUpperCase('tr-TR');
    return (
      parts[0].slice(0, 1).toLocaleUpperCase('tr-TR') +
      parts[parts.length - 1].slice(0, 1).toLocaleUpperCase('tr-TR')
    );
  }

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 2600);
  }

  function showFeedback(node, message, isSuccess) {
    if (!message) {
      node.textContent = '';
      node.classList.add('hidden');
      node.classList.remove('is-success');
      return;
    }
    node.textContent = message;
    node.classList.remove('hidden');
    node.classList.toggle('is-success', Boolean(isSuccess));
  }

  function setDrawError(message) {
    if (!message) {
      el.drawErrorBox.textContent = '';
      el.drawErrorBox.classList.add('hidden');
      return;
    }
    el.drawErrorBox.textContent = message;
    el.drawErrorBox.classList.remove('hidden');
  }

  function getBaseUrl() {
    return window.location.href.split('#')[0];
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Fallback below
      }
    }

    const temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.left = '-9999px';
    document.body.appendChild(temp);
    temp.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(temp);
    return ok;
  }

  // ==================== PARTICIPANTS ====================
  function addParticipantNames(rawInput) {
    const tokens = rawInput
      .split(/[\n,;]+/)
      .map(cleanDisplayName)
      .filter(Boolean);

    if (tokens.length === 0) {
      showFeedback(el.participantFeedback, 'Lütfen geçerli bir isim yazın.', false);
      return 0;
    }

    const existingKeys = new Set(state.participants.map((p) => normalizeNameKey(p.name)));
    let addedCount = 0;
    const duplicates = [];

    for (const name of tokens) {
      const safeName = name.slice(0, 60);
      const key = normalizeNameKey(safeName);
      if (existingKeys.has(key)) {
        duplicates.push(safeName);
        continue;
      }
      existingKeys.add(key);
      state.participants.push({
        id: nextId('p'),
        name: safeName,
      });
      addedCount++;
    }

    setDrawError('');

    if (addedCount > 0 && duplicates.length > 0) {
      showFeedback(
        el.participantFeedback,
        `${addedCount} kişi eklendi. Zaten listede olanlar atlandı: ${duplicates.slice(0, 3).join(', ')}`,
        true
      );
    } else if (addedCount > 0) {
      if (addedCount > 1) {
        showFeedback(el.participantFeedback, `${addedCount} katılımcı listeye eklendi.`, true);
      } else {
        showFeedback(el.participantFeedback, '', false);
      }
    } else if (duplicates.length > 0) {
      showFeedback(
        el.participantFeedback,
        `"${duplicates[0]}" zaten listede. Aynı isimde iki kişi varsa soyadı ekleyin.`,
        false
      );
    }

    renderOrganizer();
    return addedCount;
  }

  function removeParticipant(participantId) {
    state.participants = state.participants.filter((p) => p.id !== participantId);
    state.exclusions = state.exclusions.filter(
      (r) => r.fromId !== participantId && r.toId !== participantId
    );
    showFeedback(el.participantFeedback, '', false);
    showFeedback(el.exclusionFeedback, '', false);
    setDrawError('');
    renderOrganizer();
  }

  // ==================== EXCLUSIONS ====================
  function getParticipantById(id) {
    return state.participants.find((p) => p.id === id) || null;
  }

  function addExclusionRule() {
    const fromId = el.exclFromSelect.value;
    const toId = el.exclToSelect.value;
    const mutual = el.exclDirectionBtn.dataset.mutual === 'true';

    if (!fromId || !toId) {
      showFeedback(el.exclusionFeedback, 'Lütfen iki katılımcı seçin.', false);
      return;
    }

    if (fromId === toId) {
      showFeedback(
        el.exclusionFeedback,
        'Katılımcılar zaten kendi kendilerini çekemez; farklı iki kişi seçin.',
        false
      );
      return;
    }

    // Check if an existing rule already covers this pair
    const exactOrCovering = state.exclusions.find(
      (r) =>
        (r.mutual &&
          ((r.fromId === fromId && r.toId === toId) || (r.fromId === toId && r.toId === fromId))) ||
        (!mutual && !r.mutual && r.fromId === fromId && r.toId === toId)
    );

    if (exactOrCovering) {
      showFeedback(el.exclusionFeedback, 'Bu yasaklı eşleşme kuralı zaten mevcut.', false);
      return;
    }

    // If adding mutual, replace any existing one-way rules between this pair
    if (mutual) {
      state.exclusions = state.exclusions.filter(
        (r) =>
          !(
            (r.fromId === fromId && r.toId === toId) ||
            (r.fromId === toId && r.toId === fromId)
          )
      );
      state.exclusions.push({
        id: nextId('ex'),
        fromId,
        toId,
        mutual: true,
      });
    } else {
      // If reverse one-way exists, merge cleanly into a mutual rule
      const reverseIdx = state.exclusions.findIndex(
        (r) => !r.mutual && r.fromId === toId && r.toId === fromId
      );
      if (reverseIdx !== -1) {
        state.exclusions[reverseIdx].mutual = true;
      } else {
        state.exclusions.push({
          id: nextId('ex'),
          fromId,
          toId,
          mutual: false,
        });
      }
    }

    showFeedback(el.exclusionFeedback, '', false);
    setDrawError('');
    renderOrganizer();
  }

  function removeExclusion(ruleId) {
    state.exclusions = state.exclusions.filter((r) => r.id !== ruleId);
    showFeedback(el.exclusionFeedback, '', false);
    setDrawError('');
    renderOrganizer();
  }

  function syncExclusionSelects() {
    const prevFrom = el.exclFromSelect.value;
    const prevTo = el.exclToSelect.value;

    el.exclFromSelect.innerHTML = '';
    el.exclToSelect.innerHTML = '';

    state.participants.forEach((p) => {
      const opt1 = document.createElement('option');
      opt1.value = p.id;
      opt1.textContent = p.name;
      el.exclFromSelect.appendChild(opt1);

      const opt2 = document.createElement('option');
      opt2.value = p.id;
      opt2.textContent = p.name;
      el.exclToSelect.appendChild(opt2);
    });

    if (state.participants.some((p) => p.id === prevFrom)) {
      el.exclFromSelect.value = prevFrom;
    } else if (state.participants[0]) {
      el.exclFromSelect.value = state.participants[0].id;
    }

    if (
      state.participants.some((p) => p.id === prevTo) &&
      prevTo !== el.exclFromSelect.value
    ) {
      el.exclToSelect.value = prevTo;
    } else {
      const different = state.participants.find((p) => p.id !== el.exclFromSelect.value);
      if (different) el.exclToSelect.value = different.id;
    }
  }

  // ==================== RENDER ORGANIZER ====================
  function renderOrganizer() {
    const count = state.participants.length;
    el.participantCountBadge.textContent = `${count} kişi`;
    el.participantCountBadge.classList.toggle('is-ready', count >= 3);

    el.participantEmptyState.classList.toggle('hidden', count > 0);
    el.clearParticipantsBtn.classList.toggle('hidden', count === 0);

    // Render participant chips
    el.participantList.innerHTML = '';
    state.participants.forEach((p) => {
      const li = document.createElement('li');
      li.className = 'chip';

      const dot = document.createElement('span');
      dot.className = 'chip-dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = getInitials(p.name);

      const nameSpan = document.createElement('span');
      nameSpan.textContent = p.name;

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'chip-remove';
      removeBtn.setAttribute('aria-label', `${p.name} kişisini çıkar`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => removeParticipant(p.id));

      li.append(dot, nameSpan, removeBtn);
      el.participantList.appendChild(li);
    });

    // Exclusions section
    const canExclude = count >= 2;
    el.exclusionLockedHint.classList.toggle('hidden', canExclude);
    el.exclusionBuilder.classList.toggle('hidden', !canExclude);

    if (canExclude) {
      syncExclusionSelects();
    }

    const exclCount = state.exclusions.length;
    el.exclusionCountBadge.textContent = `${exclCount} kural`;
    el.exclusionCountBadge.classList.toggle('hidden', exclCount === 0);

    el.exclusionList.innerHTML = '';
    state.exclusions.forEach((rule) => {
      const fromP = getParticipantById(rule.fromId);
      const toP = getParticipantById(rule.toId);
      if (!fromP || !toP) return;

      const li = document.createElement('li');
      li.className = 'chip chip-rule';

      const fromSpan = document.createElement('span');
      fromSpan.textContent = fromP.name;

      const arrowSpan = document.createElement('span');
      arrowSpan.className = 'rule-arrow';
      arrowSpan.textContent = rule.mutual ? '↔' : '→';
      arrowSpan.title = rule.mutual
        ? 'Birbirini çekemez'
        : `${fromP.name}, ${toP.name} kişisini çekemez`;

      const toSpan = document.createElement('span');
      toSpan.textContent = toP.name;

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'chip-remove';
      removeBtn.setAttribute(
        'aria-label',
        `${fromP.name} ve ${toP.name} kuralını kaldır`
      );
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => removeExclusion(rule.id));

      li.append(fromSpan, arrowSpan, toSpan, removeBtn);
      el.exclusionList.appendChild(li);
    });

    // Sync mode radio UI
    el.modeRadios.forEach((radio) => {
      radio.checked = radio.value === state.drawMode;
    });
    el.modeCards.forEach((card) => {
      card.classList.toggle('is-selected', card.dataset.modeCard === state.drawMode);
    });

    // Draw readiness
    const ready = count >= 3;
    el.generateDrawBtn.disabled = !ready;
    if (!ready) {
      const remaining = 3 - count;
      el.drawReadinessHint.textContent =
        count === 0
          ? 'Kurayı başlatmak için en az 3 katılımcı ekleyin.'
          : `Gizli çekiliş için en az ${remaining} kişi daha ekleyin.`;
    } else {
      const modeLabel =
        state.drawMode === 'chain' ? 'Kesintisiz Zincir Modu ile ' : '';
      el.drawReadinessHint.textContent =
        exclCount > 0
          ? `${modeLabel}${count} katılımcı ve ${exclCount} yasaklı eşleşme kuralıyla kura çekmeye hazır.`
          : `${modeLabel}${count} katılımcı için gizli bağlantılar oluşturulmaya hazır.`;
    }
  }

  // ==================== GENERATE & SHARE ====================
  function persistShareState() {
    try {
      if (state.activeDraw) {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(state.activeDraw));
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch (_) {
      // Ignore storage quota / privacy mode restrictions
    }
  }

  function restoreShareState() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.links) && parsed.links.length >= 3) {
        return parsed;
      }
    } catch (_) {
      // Ignore parse errors
    }
    return null;
  }

  function runDraw() {
    setDrawError('');

    const result = window.KuraMatcher.generateDraw(state.participants, state.exclusions, {
      mode: state.drawMode,
    });
    if (!result.ok) {
      setDrawError(result.error);
      return false;
    }

    const title = cleanDisplayName(el.eventTitleInput.value) || DEFAULT_EVENT_TITLE;
    const note = cleanDisplayName(el.eventNoteInput.value);
    const baseUrl = getBaseUrl();

    // Only keep opaque URLs and giver names — never store plaintext receivers
    const links = result.assignments.map((pair) => {
      const token = window.KuraCrypto.encodePayload({
        giver: pair.giver.name,
        receiver: pair.receiver.name,
        title,
        note,
      });
      return {
        id: pair.giver.id,
        giverName: pair.giver.name,
        url: `${baseUrl}#s=${token}`,
        sent: false,
      };
    });

    state.activeDraw = { title, note, mode: state.drawMode, links };
    persistShareState();
    showView('share');
    renderShareView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return true;
  }

  function buildWhatsAppUrl(item, title) {
    const lines = [
      `Merhaba ${item.giverName}! 🎁`,
      `${title} çekilişinde kime hediye alacağını görmek için sana özel gizli bağlantıya tıkla:`,
      item.url,
      '',
      '(Sadece sen aç, sürpriz bozulmasın!)',
    ];
    return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
  }

  function markLinkSent(linkId, isSent) {
    if (!state.activeDraw) return;
    const item = state.activeDraw.links.find((l) => l.id === linkId);
    if (!item) return;
    item.sent = isSent;
    persistShareState();
    renderShareView();
  }

  function renderShareView() {
    if (!state.activeDraw) return;
    const { title, note, mode, links } = state.activeDraw;
    const total = links.length;
    const sentCount = links.filter((l) => l.sent).length;
    const pct = total > 0 ? Math.round((sentCount / total) * 100) : 0;

    el.shareHeading.textContent = `${title} — Kura Hazır!`;
    const isChain = mode === 'chain';
    el.shareModeBadge.textContent = isChain ? 'Kesintisiz Zincir Modu (Tek Halka)' : '';
    el.shareModeBadge.classList.toggle('hidden', !isChain);
    el.shareChainTip.classList.toggle('hidden', !isChain);
    el.shareProgressText.textContent = `${sentCount} / ${total} bağlantı paylaşıldı`;
    el.shareMetaNote.textContent = note ? `Not: ${note}` : '';
    el.shareProgressBar.style.width = `${pct}%`;

    el.shareLinksList.innerHTML = '';
    links.forEach((item) => {
      const li = document.createElement('li');
      li.className = `share-row${item.sent ? ' is-sent' : ''}`;

      // Left: check + name
      const personDiv = document.createElement('div');
      personDiv.className = 'share-person';

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = 'sent-check-btn';
      checkBtn.setAttribute(
        'aria-label',
        item.sent
          ? `${item.giverName} gönderildi işaretini kaldır`
          : `${item.giverName} gönderildi olarak işaretle`
      );
      checkBtn.setAttribute('aria-pressed', String(item.sent));
      checkBtn.innerHTML =
        '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      checkBtn.addEventListener('click', () => markLinkSent(item.id, !item.sent));

      const infoDiv = document.createElement('div');
      infoDiv.className = 'share-person-info';

      const nameDiv = document.createElement('div');
      nameDiv.className = 'share-person-name';
      nameDiv.textContent = item.giverName;

      const statusDiv = document.createElement('div');
      statusDiv.className = 'share-person-status';
      statusDiv.textContent = item.sent ? 'Gönderildi ✓' : 'Henüz paylaşılmadı';

      infoDiv.append(nameDiv, statusDiv);
      personDiv.append(checkBtn, infoDiv);

      // Right: Copy, WhatsApp, Open
      const actionsDiv = document.createElement('div');
      actionsDiv.className = 'share-row-actions';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn btn-secondary btn-sm';
      copyBtn.textContent = 'Linki Kopyala';
      copyBtn.addEventListener('click', async () => {
        const ok = await copyToClipboard(item.url);
        if (ok) {
          markLinkSent(item.id, true);
          showToast(`${item.giverName} için gizli link kopyalandı!`);
        } else {
          showToast('Kopyalama başarısız oldu, lütfen tekrar deneyin.');
        }
      });

      const waLink = document.createElement('a');
      waLink.className = 'btn btn-whatsapp btn-sm';
      waLink.href = buildWhatsAppUrl(item, title);
      waLink.target = '_blank';
      waLink.rel = 'noopener noreferrer';
      waLink.textContent = 'WhatsApp';
      waLink.addEventListener('click', () => {
        markLinkSent(item.id, true);
      });

      const openLink = document.createElement('a');
      openLink.className = 'btn btn-ghost btn-sm';
      openLink.href = item.url;
      openLink.target = '_blank';
      openLink.rel = 'noopener noreferrer';
      openLink.title = `${item.giverName} sensen kendi zarfını aç`;
      openLink.textContent = 'Zarfı Aç ↗';

      actionsDiv.append(copyBtn, waLink, openLink);
      li.append(personDiv, actionsDiv);
      el.shareLinksList.appendChild(li);
    });
  }

  // ==================== REVEAL FLOW ====================
  function showSealedState() {
    if (!state.activeReveal) return;
    // Ensure receiver name is cleared from DOM whenever sealed
    el.revealedReceiverName.textContent = '';
    el.revealedNoteText.textContent = '';

    const title = state.activeReveal.title || DEFAULT_EVENT_TITLE;
    el.revealEventBadge.textContent = title;
    el.revealGiverName.textContent = state.activeReveal.giver;
    el.revealGuardName.textContent = state.activeReveal.giver;

    el.envelopeError.classList.add('hidden');
    el.envelopeRevealed.classList.add('hidden');
    el.envelopeSealed.classList.remove('hidden');
  }

  function unsealEnvelope() {
    if (!state.activeReveal) return;
    const { giver, receiver, title, note } = state.activeReveal;

    el.revealedEventBadge.textContent = title || DEFAULT_EVENT_TITLE;
    el.revealedGiverName.textContent = giver;
    el.revealedReceiverName.textContent = receiver;

    if (note) {
      el.revealedNoteText.textContent = note;
      el.revealedNoteBox.classList.remove('hidden');
    } else {
      el.revealedNoteText.textContent = '';
      el.revealedNoteBox.classList.add('hidden');
    }

    el.envelopeSealed.classList.add('hidden');
    el.envelopeRevealed.classList.remove('hidden');

    if (window.KuraEffects) {
      window.KuraEffects.launchConfetti();
    }
  }

  function openSecretToken(token) {
    showView('reveal');
    try {
      const payload = window.KuraCrypto.decodePayload(token);
      state.activeReveal = payload;
      showSealedState();
    } catch (err) {
      state.activeReveal = null;
      el.envelopeSealed.classList.add('hidden');
      el.envelopeRevealed.classList.add('hidden');
      el.envelopeError.classList.remove('hidden');
      el.envelopeErrorText.textContent =
        (err && err.message ? `${err.message} ` : '') +
        'Lütfen çekilişi düzenleyen kişiden bağlantını tekrar göndermesini iste.';
    }
  }

  // ==================== ROUTING & VIEW SWITCHING ====================
  function showView(viewName) {
    el.organizerView.classList.toggle('hidden', viewName !== 'organizer');
    el.shareView.classList.toggle('hidden', viewName !== 'share');
    el.revealView.classList.toggle('hidden', viewName !== 'reveal');
  }

  function handleRoute() {
    const hash = window.location.hash || '';
    if (hash.startsWith('#s=') && hash.length > 3) {
      const token = hash.slice(3);
      openSecretToken(token);
      return;
    }

    state.activeReveal = null;
    if (state.activeDraw) {
      showView('share');
      renderShareView();
    } else {
      showView('organizer');
      renderOrganizer();
    }
  }

  function navigateHome(e) {
    if (e) e.preventDefault();
    if (window.location.hash) {
      if (window.history && window.history.pushState) {
        window.history.pushState('', document.title, window.location.pathname + window.location.search);
      } else {
        window.location.hash = '';
      }
    }
    state.activeReveal = null;
    state.activeDraw = null;
    persistShareState();
    showView('organizer');
    renderOrganizer();
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Snow toggle
    el.snowToggleBtn.addEventListener('click', () => {
      if (!window.KuraEffects) return;
      const active = window.KuraEffects.toggleSnow();
      el.snowToggleBtn.setAttribute('aria-pressed', String(active));
      el.snowToggleLabel.textContent = active ? 'Kar Açık' : 'Kar Kapalı';
    });

    // Brand / home links
    el.brandHomeLink.addEventListener('click', navigateHome);
    el.createOwnDrawLink.addEventListener('click', navigateHome);
    el.errorHomeLink.addEventListener('click', navigateHome);

    // Add single / pasted participant
    el.addParticipantForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = el.participantInput.value;
      const added = addParticipantNames(value);
      if (added > 0) {
        el.participantInput.value = '';
      }
      el.participantInput.focus();
    });

    // Support direct multi-line paste into the single-line input
    el.participantInput.addEventListener('paste', (e) => {
      const text = (e.clipboardData || window.clipboardData)?.getData('text');
      if (text && /[\n,;]/.test(text)) {
        e.preventDefault();
        addParticipantNames(text);
        el.participantInput.value = '';
      }
    });

    // Bulk panel toggle
    el.toggleBulkBtn.addEventListener('click', () => {
      const opening = el.bulkPanel.classList.contains('hidden');
      el.bulkPanel.classList.toggle('hidden', !opening);
      el.toggleBulkBtn.setAttribute('aria-expanded', String(opening));
      if (opening) el.bulkTextarea.focus();
    });

    el.cancelBulkBtn.addEventListener('click', () => {
      el.bulkPanel.classList.add('hidden');
      el.toggleBulkBtn.setAttribute('aria-expanded', 'false');
      el.bulkTextarea.value = '';
    });

    el.applyBulkBtn.addEventListener('click', () => {
      const added = addParticipantNames(el.bulkTextarea.value);
      if (added > 0) {
        el.bulkTextarea.value = '';
        el.bulkPanel.classList.add('hidden');
        el.toggleBulkBtn.setAttribute('aria-expanded', 'false');
      }
    });

    el.clearParticipantsBtn.addEventListener('click', () => {
      if (
        state.participants.length > 0 &&
        window.confirm('Tüm katılımcılar ve yasaklı eşleşme kuralları temizlensin mi?')
      ) {
        state.participants = [];
        state.exclusions = [];
        showFeedback(el.participantFeedback, '', false);
        showFeedback(el.exclusionFeedback, '', false);
        setDrawError('');
        renderOrganizer();
      }
    });

    // Exclusion direction toggle
    el.exclDirectionBtn.addEventListener('click', () => {
      const currentlyMutual = el.exclDirectionBtn.dataset.mutual === 'true';
      const nextMutual = !currentlyMutual;
      el.exclDirectionBtn.dataset.mutual = String(nextMutual);
      el.exclDirectionBtn.querySelector('.direction-symbol').textContent = nextMutual ? '↔' : '→';
      el.exclDirectionBtn.querySelector('.direction-text').textContent = nextMutual
        ? 'Karşılıklı'
        : 'Tek yönlü';
      el.exclDirectionBtn.setAttribute(
        'aria-label',
        nextMutual
          ? 'Eşleşme yönü: Karşılıklı birbirini çekemesin'
          : 'Eşleşme yönü: Birinci kişi ikinciyi çekemesin'
      );
      el.exclusionHelperText.innerHTML = nextMutual
        ? '<strong>Karşılıklı (↔):</strong> Seçilen iki kişi birbirini çekemez. Sadece tek tarafı engellemek için ortadaki düğmeye tıklayın.'
        : '<strong>Tek yönlü (→):</strong> Yalnızca ilk seçilen kişi ikinci kişiyi çekemez (tersi serbesttir).';
    });

    // Keep selects from pointing to the same person automatically
    el.exclFromSelect.addEventListener('change', () => {
      if (el.exclFromSelect.value === el.exclToSelect.value) {
        const other = state.participants.find((p) => p.id !== el.exclFromSelect.value);
        if (other) el.exclToSelect.value = other.id;
      }
    });

    el.exclToSelect.addEventListener('change', () => {
      if (el.exclToSelect.value === el.exclFromSelect.value) {
        const other = state.participants.find((p) => p.id !== el.exclToSelect.value);
        if (other) el.exclFromSelect.value = other.id;
      }
    });

    el.addExclusionBtn.addEventListener('click', addExclusionRule);

    // Draw mode selection
    el.modeRadios.forEach((radio) => {
      radio.addEventListener('change', () => {
        if (radio.checked) {
          state.drawMode = radio.value === 'chain' ? 'chain' : 'standard';
          setDrawError('');
          renderOrganizer();
        }
      });
    });

    // Generate draw
    el.generateDrawBtn.addEventListener('click', runDraw);

    // Share actions
    el.backToEditBtn.addEventListener('click', () => {
      const anySent = state.activeDraw && state.activeDraw.links.some((l) => l.sent);
      if (
        anySent &&
        !window.confirm(
          'Bazı bağlantıları paylaştınız. Listeye dönerseniz yeni kura çektiğinizde eski bağlantılar geçersiz olur. Devam edilsin mi?'
        )
      ) {
        return;
      }
      state.activeDraw = null;
      persistShareState();
      showView('organizer');
      renderOrganizer();
    });

    el.redrawBtn.addEventListener('click', () => {
      const anySent = state.activeDraw && state.activeDraw.links.some((l) => l.sent);
      if (
        anySent &&
        !window.confirm(
          'Bazı bağlantıları zaten paylaştınız! Yeniden kura çekerseniz tüm bağlantıları baştan göndermeniz gerekir. Emin misiniz?'
        )
      ) {
        return;
      }

      // If page was refreshed and participants weren't in memory, reconstruct minimal list from share names
      if (state.participants.length < 3 && state.activeDraw) {
        state.participants = state.activeDraw.links.map((l) => ({
          id: l.id,
          name: l.giverName,
        }));
      }

      if (runDraw()) {
        showToast('Yeni kura çekildi ve yeni gizli bağlantılar oluşturuldu!');
      }
    });

    // Reveal envelope controls
    el.waxSealBtn.addEventListener('click', unsealEnvelope);
    el.hideSecretBtn.addEventListener('click', showSealedState);

    window.addEventListener('hashchange', handleRoute);
  }

  // ==================== INIT ====================
  function init() {
    if (window.location.protocol === 'file:') {
      el.localFileBanner.classList.remove('hidden');
    }

    if (window.KuraEffects) {
      const snowStarted = window.KuraEffects.initSnow(el.snowCanvas);
      el.snowToggleBtn.setAttribute('aria-pressed', String(snowStarted));
      el.snowToggleLabel.textContent = snowStarted ? 'Kar Açık' : 'Kar Kapalı';
      window.KuraEffects.initConfetti(el.confettiCanvas);
    }

    // Restore active share session only if we are not opening a direct #s= secret link
    if (!window.location.hash.startsWith('#s=')) {
      const saved = restoreShareState();
      if (saved) {
        state.activeDraw = saved;
        state.drawMode = saved.mode === 'chain' ? 'chain' : 'standard';
        state.participants = saved.links.map((l) => ({ id: l.id, name: l.giverName }));
      }
    }

    bindEvents();
    handleRoute();
  }

  init();
})();
