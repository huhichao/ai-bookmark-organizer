import { checkBuiltInAiAvailability } from '../core/ai-client.js';
import { analyzeBookmarkTree, resolveScopeBehavior } from '../core/analyzer.js';
import { applyOrganizationPlan } from '../core/applier.js';
import { PROVIDER_PRESETS, STORAGE_KEYS, getProviderLabel } from '../core/constants.js';
import { applyI18nToDocument, getLocalizedDefaults, resolveLanguage, t } from '../core/i18n.js';
import {
  buildManualPromptBundle,
  buildPlanFromAiResponse,
  generateAiOrganizationPlan,
} from '../core/planner.js';
import {
  getSnapshotHistory,
  restoreSnapshotById,
} from '../core/snapshot.js';
import { loadSettings, saveSettings } from '../core/storage.js';

let currentAnalysis = null;
let currentPlan = null;
let currentSettings = null;
let currentLang = 'en';
let currentMode = 'api'; // 'api' | 'manual'
let builtInStatus = 'unsupported';
let snapshotHistory = [];
let lastStatusSpec = null;
let activePlanAbortController = null;
let isBusy = false;
let bookmarkRefreshTimer = null;

const el = (id) => document.getElementById(id);

function createSvgIcon(kind, className = '') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '15');
  svg.setAttribute('height', '15');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);

  const addPath = (d) => {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  };

  if (kind === 'ok') {
    addPath('M3 8.5l3.2 3.2L13 4.8');
  } else if (kind === 'err') {
    addPath('M8 2.2L14 13H2L8 2.2z');
    addPath('M8 6.2v3');
    addPath('M8 11.2h.01');
  } else if (kind === 'loading') {
    svg.setAttribute('class', `${className} spin-svg`.trim());
    addPath('M13.5 8a5.5 5.5 0 1 1-1.6-3.9');
  } else if (kind === 'folder') {
    addPath('M2 4.5A1.5 1.5 0 0 1 3.5 3h3l1.3 1.5h4.7A1.5 1.5 0 0 1 14 6v5.5A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5v-7z');
  } else if (kind === 'temp') {
    addPath('M8 3.2v4.8l3 1.8');
    addPath('M13.5 8a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z');
  } else if (kind === 'dup') {
    addPath('M5 5h8v8H5z');
    addPath('M3 11V3h8');
  } else if (kind === 'archive') {
    addPath('M2.5 3.5h11v3h-11z');
    addPath('M3.5 6.5v6h9v-6');
    addPath('M6.5 9.5h3');
  } else if (kind === 'empty') {
    addPath('M3 5h10l-.8 8H3.8L3 5z');
    addPath('M6 3h4');
  } else {
    addPath('M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z');
    addPath('M8 7v3.5');
    addPath('M8 5h.01');
  }
  return svg;
}

function updateStatusProgress(cur = null, total = null, showIndeterminate = false) {
  const prog = el('statusProgress');
  if (typeof cur === 'number' && typeof total === 'number' && total > 0) {
    prog.max = total;
    prog.value = cur;
    prog.classList.remove('hidden');
  } else if (showIndeterminate) {
    prog.removeAttribute('value');
    prog.classList.remove('hidden');
  } else {
    prog.classList.add('hidden');
  }
}

function renderStatusBanner(msg, kind = 'info') {
  const banner = el('statusBanner');
  const textNode = el('statusText');
  const iconNode = el('statusIcon');
  banner.className = `status-banner ${kind}`;
  textNode.textContent = msg;
  iconNode.replaceChildren(createSvgIcon(kind));
  if (kind !== 'loading') {
    updateStatusProgress(null, null, false);
  }
}

function setStatus(msg, kind = 'info') {
  lastStatusSpec = null;
  renderStatusBanner(msg, kind);
  // Extract batch progress (e.g. "1/4") if present in loading message
  if (kind === 'loading') {
    const batchMatch = String(msg).match(/(\d+)\s*\/\s*(\d+)/);
    if (batchMatch) {
      updateStatusProgress(Number(batchMatch[1]), Number(batchMatch[2]));
    } else {
      const pctMatch = String(msg).match(/(\d+)\s*%/);
      if (pctMatch) {
        updateStatusProgress(Number(pctMatch[1]), 100);
      } else {
        updateStatusProgress(null, null, true);
      }
    }
  }
}

function setStatusKey(key, vars = {}, kind = 'info') {
  lastStatusSpec = { key, vars, kind };
  renderStatusBanner(t(key, vars, currentLang), kind);
  if (kind === 'loading') {
    updateStatusProgress(null, null, true);
  }
}

function updateStepBadges() {
  const hasPlan = Boolean(currentPlan);
  const badge1 = el('stepBadge1');
  const badge2 = el('stepBadge2');
  const badge3 = el('stepBadge3');

  badge1.className = `step-badge ${currentAnalysis ? 'done' : 'active'}`;
  badge1.textContent = currentAnalysis ? '✓' : '1';

  badge2.className = `step-badge ${hasPlan ? 'done' : 'active'}`;
  badge2.textContent = hasPlan ? '✓' : '2';

  badge3.className = `step-badge ${hasPlan ? 'active' : ''}`;
  badge3.textContent = '3';

  // Keep one clear primary action on screen: demote step-2 primary button once preview is ready
  const btnAiPlan = el('btnAiPlan');
  const btnParseManual = el('btnParseManual');
  if (hasPlan) {
    btnAiPlan.classList.remove('btn-primary');
    btnAiPlan.classList.add('btn-secondary');
    btnParseManual.classList.remove('btn-primary');
    btnParseManual.classList.add('btn-secondary');
  } else {
    btnAiPlan.classList.add('btn-primary');
    btnAiPlan.classList.remove('btn-secondary');
    btnParseManual.classList.add('btn-primary');
    btnParseManual.classList.remove('btn-secondary');
  }
}

function updateModelBadge() {
  if (!currentSettings) return;
  if (currentMode === 'manual') {
    el('modelBadge').textContent = t('modeBadgeManual', {}, currentLang);
    return;
  }
  const label = getProviderLabel(currentSettings.provider, currentLang);
  el('modelBadge').textContent = `${label} · ${currentSettings.model || t('modelUnset', {}, currentLang)}`;
}

function clearPreview() {
  currentPlan = null;
  el('previewBox').classList.add('hidden');
  el('previewTree').replaceChildren();
  el('previewSummary').textContent = '';
  el('previewNotes').classList.add('hidden');
  el('previewNotes').textContent = '';
  el('btnApply').disabled = true;
  el('btnApplyInline').disabled = true;
  el('btnTogglePreviewAll').setAttribute('aria-expanded', 'false');
  updateStepBadges();
}

function updateToggleAllButtonState() {
  const items = el('previewTree').querySelectorAll(':scope > details');
  const allOpen = items.length > 0 && Array.prototype.every.call(items, (d) => d.open);
  el('btnTogglePreviewAll').setAttribute('aria-expanded', String(allOpen));
}

function updateApiActionUi() {
  if (!currentSettings) return;
  const preset = PROVIDER_PRESETS[currentSettings.provider];
  const activeCount = currentAnalysis?.stats?.activeCount ?? 0;
  const needsKeyNow = Boolean(preset?.needsKey && !currentSettings.apiKey && activeCount > 0);
  el('apiKeyNotice').classList.toggle('hidden', !needsKeyNow);

  const builtInReady = builtInStatus === 'available' || builtInStatus === 'downloadable' || builtInStatus === 'downloading';
  el('btnNoticeBuiltIn').classList.toggle('hidden', !builtInReady);

  if (!isBusy) {
    el('btnAiPlan').textContent = activeCount === 0
      ? t('btnLocalPlan', {}, currentLang)
      : t('btnAiPlan', {}, currentLang);
  }

  const largeWarn = el('manualLargeWarn');
  if (activeCount > 100) {
    largeWarn.textContent = t('manualLargeWarn', { count: activeCount }, currentLang);
    largeWarn.classList.remove('hidden');
  } else {
    largeWarn.classList.add('hidden');
  }
}

function getSelectedSnapshot() {
  if (snapshotHistory.length === 0) return null;
  const sel = el('undoSnapshotSelect');
  if (snapshotHistory.length > 1 && sel.value) {
    return snapshotHistory.find((s) => s.id === sel.value) || snapshotHistory[0];
  }
  return snapshotHistory[0];
}

function renderSnapshotControls() {
  const undoBtn = el('btnUndo');
  const undoMeta = el('undoMeta');
  const historyWrap = el('undoHistoryWrap');
  const select = el('undoSnapshotSelect');

  undoBtn.disabled = snapshotHistory.length === 0 || isBusy;

  if (snapshotHistory.length === 0) {
    undoMeta.classList.add('hidden');
    historyWrap.classList.add('hidden');
    return;
  }

  if (snapshotHistory.length > 1) {
    const prevVal = select.value;
    select.replaceChildren();
    for (const snap of snapshotHistory) {
      const opt = document.createElement('option');
      opt.value = snap.id;
      opt.textContent = t('undoSnapOption', {
        dt: new Date(snap.createdAt).toLocaleString(),
        count: snap.totalUrls,
      }, currentLang);
      select.appendChild(opt);
    }
    if (prevVal && snapshotHistory.some((s) => s.id === prevVal)) {
      select.value = prevVal;
    }
    historyWrap.classList.remove('hidden');
  } else {
    historyWrap.classList.add('hidden');
  }

  const activeSnap = getSelectedSnapshot();
  if (activeSnap) {
    const dt = new Date(activeSnap.createdAt).toLocaleString();
    undoMeta.textContent = t('undoSnapMeta', { dt, count: activeSnap.totalUrls }, currentLang);
    undoMeta.classList.remove('hidden');
  }
}

async function refreshHeaderAndSnapshot() {
  currentSettings = await loadSettings();
  currentLang = resolveLanguage(currentSettings.uiLanguage);
  applyI18nToDocument(currentLang);
  updateModelBadge();

  const behavior = resolveScopeBehavior(currentSettings);
  el('quickScopeMode').value = behavior.scopeMode;
  el('quickIncludeArchived').checked = Boolean(currentSettings.includeArchived);
  el('quickIncludeOther').checked = Boolean(currentSettings.includeOtherBookmarks);
  el('quickExtractFrequent').checked = Boolean(currentSettings.extractFrequent);

  snapshotHistory = await getSnapshotHistory();
  renderSnapshotControls();
  updateApiActionUi();
}

async function scanBookmarks() {
  currentSettings = await loadSettings();
  currentLang = resolveLanguage(currentSettings.uiLanguage);
  const locDefaults = getLocalizedDefaults(currentLang);
  const behavior = resolveScopeBehavior(currentSettings);
  const tree = await chrome.bookmarks.getTree();
  currentAnalysis = analyzeBookmarkTree(tree, {
    scopeMode: behavior.scopeMode,
    recentDays: currentSettings.recentDays,
    includeRootLoose: currentSettings.includeRootLoose,
    includeOtherBookmarks: Boolean(currentSettings.includeOtherBookmarks),
    includeArchived: Boolean(currentSettings.includeArchived),
    archiveFolderName: currentSettings.archiveFolderName || locDefaults.archiveFolderName,
  });

  const { stats } = currentAnalysis;
  el('statTotal').textContent = String(stats.totalUrls);
  el('statActive').textContent = String(stats.activeCount);
  el('statDup').textContent = String(stats.duplicateCount);
  el('statEmpty').textContent = String(stats.emptyFolderCount);

  const freqFolderName = currentSettings.frequentFolderName || locDefaults.frequentFolderName;
  const freqPart = currentSettings.extractFrequent
    ? t('scanNoteFreqAi', {
        frequentFolder: freqFolderName,
        maxCount: currentSettings.frequentMaxCount || 12,
      }, currentLang)
    : '';
  const noteKey = behavior.onlyRecent
    ? 'scanNoteMainKeep'
    : behavior.shouldArchiveNonRecent
      ? 'scanNoteMain'
      : 'scanNoteAllToAi';
  el('scanNote').textContent = t(noteKey, {
    freqPart,
    recentDays: currentSettings.recentDays || 365,
    activeCount: stats.activeCount,
    historicalCount: stats.historicalCount,
    archiveFolder: currentSettings.archiveFolderName || locDefaults.archiveFolderName,
  }, currentLang);

  updateApiActionUi();
  updateStepBadges();
}

function buildItemTitleFragment(item) {
  const span = document.createElement('span');
  span.className = 'item-text';
  if (item.rename && item.rename !== item.title) {
    const oldSpan = document.createElement('span');
    oldSpan.className = 'rename-old';
    oldSpan.textContent = item.title || item.url;
    const arrow = document.createTextNode(' → ');
    const newSpan = document.createElement('span');
    newSpan.className = 'rename-new';
    newSpan.textContent = item.rename;
    span.append(oldSpan, arrow, newSpan);
  } else {
    span.textContent = item.title || item.url;
  }
  return span;
}

function movePlanBookmark(itemId, fromKind, fromFolderIdx, targetFolderName) {
  if (!currentPlan) return;
  let movedItem = null;
  if (fromKind === 'folder') {
    const srcFolder = currentPlan.folders[fromFolderIdx];
    if (!srcFolder) return;
    const idx = srcFolder.items.findIndex((it) => it.id === itemId);
    if (idx === -1) return;
    [movedItem] = srcFolder.items.splice(idx, 1);
  } else if (fromKind === 'temp') {
    const idx = currentPlan.tempItems.findIndex((it) => it.id === itemId);
    if (idx === -1) return;
    [movedItem] = currentPlan.tempItems.splice(idx, 1);
  }
  if (!movedItem) return;

  if (targetFolderName === '__TEMP__') {
    movedItem.folder = '__TEMP__';
    currentPlan.tempItems.push(movedItem);
  } else {
    let dest = currentPlan.folders.find((f) => f.name === targetFolderName);
    if (!dest) {
      dest = { name: targetFolderName, items: [] };
      currentPlan.folders.push(dest);
    }
    movedItem.folder = dest.name;
    dest.items.push(movedItem);
  }

  // Remove empty topic folders created by moving all items out
  currentPlan.folders = currentPlan.folders.filter((f) => f.items.length > 0);
  renderPreview(currentPlan, { preserveOpen: true });
  setStatusKey('statusPreviewEdited', {}, 'info');
}

function renamePlanFolder(folderIdx, newName) {
  if (!currentPlan) return;
  const trimmed = String(newName || '').trim();
  const folder = currentPlan.folders[folderIdx];
  if (!folder || !trimmed || trimmed === folder.name || trimmed === currentPlan.archiveFolderName) {
    return;
  }
  const existingIdx = currentPlan.folders.findIndex((f, idx) => idx !== folderIdx && f.name === trimmed);
  if (existingIdx !== -1) {
    // Merge into existing folder with same name
    for (const item of folder.items) {
      item.folder = trimmed;
      currentPlan.folders[existingIdx].items.push(item);
    }
    currentPlan.folders.splice(folderIdx, 1);
  } else {
    folder.name = trimmed;
    for (const item of folder.items) item.folder = trimmed;
  }
  renderPreview(currentPlan, { preserveOpen: true });
  setStatusKey('statusPreviewEdited', {}, 'info');
}

function buildEditableBookmarkList(items, fromKind, folderIdx, allFolderNames) {
  const ul = document.createElement('ul');
  ul.className = 'folder-items';
  const locDefaults = getLocalizedDefaults(currentLang);
  const tempLabel = t('tempFolderPath', {
    archiveFolder: currentPlan.archiveFolderName,
    tempFolder: currentPlan.tempFolderName || locDefaults.tempFolderName,
  }, currentLang);

  for (const item of items) {
    const li = document.createElement('li');
    const row = document.createElement('div');
    row.className = 'item-row';
    row.appendChild(buildItemTitleFragment(item));

    if (fromKind === 'folder' && (allFolderNames.length > 1 || true)) {
      const select = document.createElement('select');
      select.className = 'item-move-select';
      select.setAttribute('aria-label', `${t('previewMoveLabel', {}, currentLang)}: ${item.title || item.url}`);
      for (const fname of allFolderNames) {
        const opt = document.createElement('option');
        opt.value = fname;
        opt.textContent = fname;
        if (fname === currentPlan.folders[folderIdx]?.name) opt.selected = true;
        select.appendChild(opt);
      }
      const tempOpt = document.createElement('option');
      tempOpt.value = '__TEMP__';
      tempOpt.textContent = tempLabel;
      select.appendChild(tempOpt);

      select.addEventListener('change', (e) => {
        movePlanBookmark(item.id, 'folder', folderIdx, e.target.value);
      });
      row.appendChild(select);
    } else if (fromKind === 'temp') {
      const restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.className = 'btn-micro';
      restoreBtn.textContent = t('previewRestoreFromTemp', {}, currentLang);
      restoreBtn.addEventListener('click', () => {
        const fallbackTarget = allFolderNames[0] || currentPlan.fallbackFolderName || locDefaults.fallbackFolderName;
        movePlanBookmark(item.id, 'temp', -1, fallbackTarget);
      });
      row.appendChild(restoreBtn);
    }

    li.appendChild(row);
    ul.appendChild(li);
  }
  return ul;
}

function renderPreview(plan, { preserveOpen = false } = {}) {
  const prevOpenKeys = new Set();
  if (preserveOpen) {
    for (const d of el('previewTree').querySelectorAll(':scope > details[open]')) {
      if (d.dataset.groupKey) prevOpenKeys.add(d.dataset.groupKey);
    }
  }

  currentPlan = plan;
  el('previewBox').classList.remove('hidden');
  el('btnApply').disabled = false;
  el('btnApplyInline').disabled = false;
  updateStepBadges();

  const activeTotal = plan.folders.reduce((s, f) => s + f.items.length, 0);
  el('previewSummary').textContent = t('previewSummary', {
    foldersCount: plan.folders.length,
    activeTotal,
    tempCount: plan.tempItems.length,
    dupCount: plan.duplicateRemovals.length,
  }, currentLang);

  const notes = [];
  if (plan.unassignedCount > 0) {
    notes.push(
      t('previewUnassignedNote', {
        count: plan.unassignedCount,
        folder: plan.fallbackFolderName,
      }, currentLang)
    );
  }
  if (plan.archiveNonRecent && plan.historicalItems?.length > 0) {
    notes.push(
      t('previewHistoricalNote', {
        count: plan.historicalItems.length,
        archiveFolder: plan.archiveFolderName,
      }, currentLang)
    );
  }
  const notesEl = el('previewNotes');
  if (notes.length > 0) {
    notesEl.textContent = notes.join(' ');
    notesEl.classList.remove('hidden');
  } else {
    notesEl.classList.add('hidden');
  }

  const treeContainer = el('previewTree');
  treeContainer.replaceChildren();
  const allFolderNames = plan.folders.map((f) => f.name);

  plan.folders.forEach((folder, idx) => {
    const groupKey = `folder:${folder.name}`;
    const details = document.createElement('details');
    details.className = 'folder-group';
    details.dataset.groupKey = groupKey;
    if (preserveOpen ? prevOpenKeys.has(groupKey) : idx < 2) {
      details.open = true;
    }

    const summary = document.createElement('summary');
    summary.className = 'folder-title';
    summary.appendChild(createSvgIcon('folder', 'group-icon'));

    const nameSpan = document.createElement('span');
    nameSpan.className = 'folder-name-text';
    nameSpan.textContent = folder.name;
    summary.appendChild(nameSpan);

    const countPill = document.createElement('span');
    countPill.className = 'count-pill';
    countPill.textContent = String(folder.items.length);
    summary.appendChild(countPill);

    const renameBtn = document.createElement('button');
    renameBtn.type = 'button';
    renameBtn.className = 'btn-micro';
    renameBtn.textContent = t('previewRenameFolderBtn', {}, currentLang);
    renameBtn.setAttribute('aria-label', `${t('previewRenameFolderBtn', {}, currentLang)} ${folder.name}`);
    renameBtn.addEventListener('click', (evt) => {
      evt.preventDefault();
      evt.stopPropagation();
      details.open = true;
      if (details.querySelector('.rename-inline-row')) return;
      const editRow = document.createElement('div');
      editRow.className = 'rename-inline-row';
      const input = document.createElement('input');
      input.type = 'text';
      input.value = folder.name;
      input.setAttribute('aria-label', t('previewRenamePrompt', {}, currentLang));
      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'btn-secondary btn-compact';
      saveBtn.textContent = t('previewRenameSave', {}, currentLang);
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn-ghost btn-compact';
      cancelBtn.textContent = t('previewRenameCancel', {}, currentLang);

      const commit = () => renamePlanFolder(idx, input.value);
      saveBtn.addEventListener('click', commit);
      cancelBtn.addEventListener('click', () => editRow.remove());
      input.addEventListener('keydown', (ke) => {
        if (ke.key === 'Enter') {
          ke.preventDefault();
          commit();
        } else if (ke.key === 'Escape') {
          editRow.remove();
        }
      });

      editRow.append(input, saveBtn, cancelBtn);
      summary.insertAdjacentElement('afterend', editRow);
      input.focus();
      input.select();
    });
    summary.appendChild(renameBtn);

    details.appendChild(summary);
    details.appendChild(buildEditableBookmarkList(folder.items, 'folder', idx, allFolderNames));
    treeContainer.appendChild(details);
  });

  if (plan.tempItems.length > 0) {
    const locDefaults = getLocalizedDefaults(currentLang);
    const groupKey = 'temp';
    const details = document.createElement('details');
    details.className = 'folder-group temp-group';
    details.dataset.groupKey = groupKey;
    details.open = preserveOpen ? prevOpenKeys.has(groupKey) : true;

    const summary = document.createElement('summary');
    summary.className = 'folder-title';
    summary.appendChild(createSvgIcon('temp', 'group-icon'));

    const nameSpan = document.createElement('span');
    nameSpan.className = 'folder-name-text';
    nameSpan.textContent = t('tempFolderPath', {
      archiveFolder: plan.archiveFolderName,
      tempFolder: plan.tempFolderName || locDefaults.tempFolderName,
    }, currentLang);
    summary.appendChild(nameSpan);

    const countPill = document.createElement('span');
    countPill.className = 'count-pill';
    countPill.textContent = String(plan.tempItems.length);
    summary.appendChild(countPill);

    details.appendChild(summary);
    details.appendChild(buildEditableBookmarkList(plan.tempItems, 'temp', -1, allFolderNames));
    treeContainer.appendChild(details);
  }

  if (plan.duplicateRemovals.length > 0) {
    const groupKey = 'dup';
    const details = document.createElement('details');
    details.className = 'folder-group dup-group';
    details.dataset.groupKey = groupKey;
    if (preserveOpen && prevOpenKeys.has(groupKey)) details.open = true;

    const summary = document.createElement('summary');
    summary.className = 'folder-title';
    summary.appendChild(createSvgIcon('dup', 'group-icon'));

    const nameSpan = document.createElement('span');
    nameSpan.className = 'folder-name-text';
    nameSpan.textContent = t('previewDupTitle', {}, currentLang);
    summary.appendChild(nameSpan);

    const countPill = document.createElement('span');
    countPill.className = 'count-pill';
    countPill.textContent = String(plan.duplicateRemovals.length);
    summary.appendChild(countPill);

    details.appendChild(summary);

    const ul = document.createElement('ul');
    ul.className = 'folder-items';
    plan.duplicateRemovals.forEach((dup, dIdx) => {
      const li = document.createElement('li');
      const row = document.createElement('div');
      row.className = 'item-row';

      const textSpan = document.createElement('span');
      textSpan.className = 'item-text';
      textSpan.appendChild(document.createTextNode(dup.title || dup.url));
      if (dup.path) {
        const pathSpan = document.createElement('span');
        pathSpan.className = 'dup-path';
        pathSpan.textContent = ` (${dup.path})`;
        textSpan.appendChild(pathSpan);
      }

      const keepBtn = document.createElement('button');
      keepBtn.type = 'button';
      keepBtn.className = 'btn-micro';
      keepBtn.textContent = t('previewKeepDup', {}, currentLang);
      keepBtn.addEventListener('click', () => {
        currentPlan.duplicateRemovals.splice(dIdx, 1);
        renderPreview(currentPlan, { preserveOpen: true });
        setStatusKey('statusPreviewEdited', {}, 'info');
      });

      row.append(textSpan, keepBtn);
      li.appendChild(row);
      ul.appendChild(li);
    });
    details.appendChild(ul);
    treeContainer.appendChild(details);
  }

  if (plan.archiveNonRecent && plan.historicalItems?.length > 0) {
    const groupKey = 'hist';
    const details = document.createElement('details');
    details.className = 'folder-group hist-group';
    details.dataset.groupKey = groupKey;
    if (preserveOpen && prevOpenKeys.has(groupKey)) details.open = true;

    const summary = document.createElement('summary');
    summary.className = 'folder-title';
    summary.appendChild(createSvgIcon('archive', 'group-icon'));

    const nameSpan = document.createElement('span');
    nameSpan.className = 'folder-name-text';
    nameSpan.textContent = `${t('previewHistoricalTitle', {}, currentLang)} → ${plan.archiveFolderName}`;
    summary.appendChild(nameSpan);

    const countPill = document.createElement('span');
    countPill.className = 'count-pill';
    countPill.textContent = String(plan.historicalItems.length);
    summary.appendChild(countPill);

    details.appendChild(summary);

    const ul = document.createElement('ul');
    ul.className = 'folder-items';
    for (const hItem of plan.historicalItems) {
      const li = document.createElement('li');
      li.appendChild(document.createTextNode(hItem.title || hItem.url));
      if (hItem.parentPath) {
        const pathSpan = document.createElement('span');
        pathSpan.className = 'dup-path';
        pathSpan.textContent = ` (${hItem.parentPath})`;
        li.appendChild(pathSpan);
      }
      ul.appendChild(li);
    }
    details.appendChild(ul);
    treeContainer.appendChild(details);
  }

  if (plan.removeEmptyFolders && plan.emptyFolders?.length > 0) {
    const groupKey = 'empty';
    const details = document.createElement('details');
    details.className = 'folder-group hist-group';
    details.dataset.groupKey = groupKey;
    if (preserveOpen && prevOpenKeys.has(groupKey)) details.open = true;

    const summary = document.createElement('summary');
    summary.className = 'folder-title';
    summary.appendChild(createSvgIcon('empty', 'group-icon'));

    const nameSpan = document.createElement('span');
    nameSpan.className = 'folder-name-text';
    nameSpan.textContent = t('previewEmptyTitle', {}, currentLang);
    summary.appendChild(nameSpan);

    const countPill = document.createElement('span');
    countPill.className = 'count-pill';
    countPill.textContent = String(plan.emptyFolders.length);
    summary.appendChild(countPill);

    details.appendChild(summary);

    const ul = document.createElement('ul');
    ul.className = 'folder-items';
    for (const ef of plan.emptyFolders) {
      const li = document.createElement('li');
      li.textContent = ef.path ? `${ef.path} / ${ef.title}` : ef.title;
      ul.appendChild(li);
    }
    details.appendChild(ul);
    treeContainer.appendChild(details);
  }

  updateToggleAllButtonState();
}

el('previewTree').addEventListener('toggle', (event) => {
  if (event.target instanceof HTMLDetailsElement) {
    updateToggleAllButtonState();
  }
}, { capture: true });

el('btnTogglePreviewAll').addEventListener('click', () => {
  const btn = el('btnTogglePreviewAll');
  const expand = btn.getAttribute('aria-expanded') !== 'true';
  for (const details of el('previewTree').querySelectorAll(':scope > details')) {
    details.open = expand;
  }
  updateToggleAllButtonState();
});

async function openOptionsAt(hash = '') {
  if (!hash) {
    chrome.runtime.openOptionsPage();
    return;
  }
  const baseUrl = chrome.runtime.getURL('src/options/options.html');
  const targetUrl = `${baseUrl}${hash}`;
  try {
    if (chrome.tabs?.query) {
      const existing = await chrome.tabs.query({ url: `${baseUrl}*` });
      if (existing.length > 0 && existing[0].id !== undefined) {
        await chrome.tabs.update(existing[0].id, { url: targetUrl, active: true });
        if (existing[0].windowId !== undefined && chrome.windows?.update) {
          await chrome.windows.update(existing[0].windowId, { focused: true });
        }
        return;
      }
    }
    if (chrome.tabs?.create) {
      await chrome.tabs.create({ url: targetUrl });
    } else {
      window.open(targetUrl, '_blank');
    }
  } catch {
    window.open(targetUrl, '_blank');
  }
}

el('btnOpenOptions').addEventListener('click', () => openOptionsAt());
el('btnNoticeSettings').addEventListener('click', () => openOptionsAt());
el('btnEditPrompt').addEventListener('click', () => openOptionsAt('#prompt-section'));

el('btnNoticeBuiltIn').addEventListener('click', async () => {
  await saveSettings({ provider: 'builtin' });
  await refreshHeaderAndSnapshot();
  setStatusKey('builtInSwitched', {}, 'ok');
});

async function handleScopeChange() {
  clearPreview();
  await saveSettings({
    scopeMode: el('quickScopeMode').value,
    includeArchived: el('quickIncludeArchived').checked,
    includeOtherBookmarks: el('quickIncludeOther').checked,
    extractFrequent: el('quickExtractFrequent').checked,
  });
  await scanBookmarks();
  const locDefaults = getLocalizedDefaults(currentLang);
  const freqFolderName = currentSettings.frequentFolderName || locDefaults.frequentFolderName;
  const freqPart = currentSettings.extractFrequent
    ? t('scanNoteFreqAi', {
        frequentFolder: freqFolderName,
        maxCount: currentSettings.frequentMaxCount || 12,
      }, currentLang)
    : '';
  setStatusKey('statusScopeUpdated', {
    freqPart,
    activeCount: currentAnalysis.stats.activeCount,
  }, 'info');
}

el('quickScopeMode').addEventListener('change', handleScopeChange);
el('quickIncludeArchived').addEventListener('change', handleScopeChange);
el('quickIncludeOther').addEventListener('change', handleScopeChange);
el('quickExtractFrequent').addEventListener('change', handleScopeChange);

el('btnScan').addEventListener('click', async () => {
  try {
    clearPreview();
    setStatusKey('statusScanning', {}, 'loading');
    await scanBookmarks();
    setStatusKey('statusScanDone', {}, 'ok');
  } catch (err) {
    setStatusKey('statusScanFail', { err: err.message }, 'err');
  }
});

el('btnAiPlan').addEventListener('click', async () => {
  if (!currentAnalysis) await scanBookmarks();

  const behavior = resolveScopeBehavior(currentSettings);
  const hasLocalCleanupWork = Boolean(
    currentAnalysis.frequentItems.length > 0 ||
    (currentSettings.deduplicateArchive !== false && currentAnalysis.duplicateRemovals.length > 0) ||
    (currentSettings.removeEmptyFolders !== false && currentAnalysis.emptyFolders.length > 0) ||
    (behavior.shouldArchiveNonRecent && currentAnalysis.historicalItems.length > 0)
  );

  // If no bookmarks need AI classification, build local cleanup/archive plan directly without an API key
  if (currentAnalysis.activeItems.length === 0) {
    if (!hasLocalCleanupWork) {
      setStatusKey('statusNothingToOrganize', {}, 'info');
      return;
    }
    const localPlan = buildPlanFromAiResponse(
      currentAnalysis,
      { folders: [], assignments: [] },
      currentSettings
    );
    renderPreview(localPlan);
    setStatusKey('statusLocalPreviewDone', {}, 'ok');
    return;
  }

  const preset = PROVIDER_PRESETS[currentSettings.provider];
  if (preset?.needsKey && !currentSettings.apiKey) {
    setStatusKey('statusMissingKey', {}, 'err');
    return;
  }

  const btn = el('btnAiPlan');
  const stopBtn = el('btnStopAiPlan');
  activePlanAbortController = new AbortController();
  const { signal } = activePlanAbortController;

  isBusy = true;
  btn.disabled = true;
  btn.textContent = t('btnAiPlanning', {}, currentLang);
  stopBtn.classList.remove('hidden');
  stopBtn.disabled = false;
  stopBtn.textContent = t('btnStopAiPlan', {}, currentLang);
  setStatusKey('statusAiRunning', {}, 'loading');
  try {
    const plan = await generateAiOrganizationPlan(
      currentAnalysis,
      currentSettings,
      (msg) => setStatus(msg, 'loading'),
      { signal }
    );
    renderPreview(plan);
    setStatusKey('statusAiDone', {}, 'ok');
  } catch (err) {
    if (err?.name === 'AbortError' || signal.aborted) {
      setStatusKey('statusAiStopped', {}, 'info');
    } else {
      setStatusKey('statusAiFail', { err: err.message }, 'err');
    }
  } finally {
    isBusy = false;
    activePlanAbortController = null;
    stopBtn.classList.add('hidden');
    stopBtn.disabled = true;
    btn.disabled = false;
    updateApiActionUi();
    renderSnapshotControls();
  }
});

el('btnStopAiPlan').addEventListener('click', () => {
  if (!activePlanAbortController) return;
  const stopBtn = el('btnStopAiPlan');
  stopBtn.disabled = true;
  stopBtn.textContent = t('btnStopping', {}, currentLang);
  setStatusKey('statusAiStopping', {}, 'loading');
  activePlanAbortController.abort();
});

function switchPlanMode(mode, { focusTab = false } = {}) {
  currentMode = mode === 'manual' ? 'manual' : 'api';
  const isManual = currentMode === 'manual';
  const tabApi = el('tabApiMode');
  const tabManual = el('tabManualMode');

  tabApi.classList.toggle('active', !isManual);
  tabApi.setAttribute('aria-selected', String(!isManual));
  tabApi.tabIndex = isManual ? -1 : 0;

  tabManual.classList.toggle('active', isManual);
  tabManual.setAttribute('aria-selected', String(isManual));
  tabManual.tabIndex = isManual ? 0 : -1;

  el('apiModePane').classList.toggle('hidden', isManual);
  el('manualBox').classList.toggle('hidden', !isManual);
  updateModelBadge();

  if (focusTab) {
    (isManual ? tabManual : tabApi).focus();
  }
}

el('tabApiMode').addEventListener('click', () => {
  switchPlanMode('api');
  setStatusKey('statusSwitchedApi', {}, 'info');
});

el('tabManualMode').addEventListener('click', () => {
  switchPlanMode('manual');
  setStatusKey('statusSwitchedManual', {}, 'info');
});

// Full ARIA APG keyboard navigation for role="tablist"
for (const tabBtn of [el('tabApiMode'), el('tabManualMode')]) {
  tabBtn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = currentMode === 'api' ? 'manual' : 'api';
      switchPlanMode(next, { focusTab: true });
      setStatusKey(next === 'manual' ? 'statusSwitchedManual' : 'statusSwitchedApi', {}, 'info');
    } else if (e.key === 'Home') {
      e.preventDefault();
      switchPlanMode('api', { focusTab: true });
      setStatusKey('statusSwitchedApi', {}, 'info');
    } else if (e.key === 'End') {
      e.preventDefault();
      switchPlanMode('manual', { focusTab: true });
      setStatusKey('statusSwitchedManual', {}, 'info');
    }
  });
}

el('btnNoticeManual').addEventListener('click', () => {
  switchPlanMode('manual');
  setStatusKey('statusSwitchedManual', {}, 'info');
});

el('btnCopyPrompt').addEventListener('click', async () => {
  try {
    if (!currentAnalysis) await scanBookmarks();
    if (currentAnalysis.activeItems.length === 0) {
      setStatusKey('statusCopyEmpty', {}, 'info');
      return;
    }
    const promptText = buildManualPromptBundle(currentAnalysis, currentSettings);
    await navigator.clipboard.writeText(promptText);
    const btn = el('btnCopyPrompt');
    btn.textContent = t('btnCopied', {}, currentLang);
    setTimeout(() => { btn.textContent = t('btnCopyPrompt', {}, currentLang); }, 1500);
    setStatusKey('statusCopied', { count: currentAnalysis.activeItems.length }, 'ok');
  } catch (err) {
    setStatusKey('statusCopyFail', { err: err.message }, 'err');
  }
});

el('btnParseManual').addEventListener('click', async () => {
  if (!currentAnalysis) await scanBookmarks();
  try {
    const raw = el('manualJsonInput').value;
    const plan = buildPlanFromAiResponse(currentAnalysis, raw, currentSettings);
    renderPreview(plan);
    setStatusKey('statusJsonOk', {}, 'ok');
  } catch (err) {
    setStatusKey('statusJsonFail', { err: err.message }, 'err');
  }
});

async function executeApplyPlan() {
  if (!currentPlan || isBusy) return;
  const planToApply = currentPlan;
  const btn = el('btnApply');
  const btnInline = el('btnApplyInline');
  isBusy = true;
  btn.disabled = true;
  btnInline.disabled = true;
  el('btnUndo').disabled = true;
  btn.textContent = t('btnApplying', {}, currentLang);
  btnInline.textContent = t('btnApplying', {}, currentLang);
  try {
    const result = await applyOrganizationPlan(planToApply, (msg) => setStatus(msg, 'loading'));
    // Invalidate applied plan so a second click can never overwrite the pre-apply snapshot
    clearPreview();
    await scanBookmarks();
    await refreshHeaderAndSnapshot();
    setStatusKey('statusApplyDone', result, 'ok');
  } catch (err) {
    btn.disabled = false;
    btnInline.disabled = false;
    setStatusKey('statusApplyFail', { err: err.message }, 'err');
  } finally {
    isBusy = false;
    btn.textContent = t('btnApply', {}, currentLang);
    btnInline.textContent = t('btnApply', {}, currentLang);
    await refreshHeaderAndSnapshot();
  }
}

el('btnApply').addEventListener('click', executeApplyPlan);
el('btnApplyInline').addEventListener('click', executeApplyPlan);

el('undoSnapshotSelect').addEventListener('change', () => {
  renderSnapshotControls();
});

const confirmUndoDialog = el('confirmUndoDialog');

// Light-dismiss fallback when <dialog closedby="any"> is unsupported
if (!('closedBy' in HTMLDialogElement.prototype) && confirmUndoDialog) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  confirmUndoDialog.addEventListener('pointerdown', (e) => {
    pressedOutside = outside(e, confirmUndoDialog);
  });
  confirmUndoDialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && outside(e, confirmUndoDialog)) confirmUndoDialog.close();
  });
}

el('btnUndo').addEventListener('click', () => {
  if (isBusy) return;
  const snap = getSelectedSnapshot();
  if (!snap) return;
  const dt = new Date(snap.createdAt).toLocaleString();
  el('confirmUndoBody').textContent = t('undoConfirmBody', { dt, count: snap.totalUrls }, currentLang);
  confirmUndoDialog.showModal();
});

confirmUndoDialog.addEventListener('close', async () => {
  const choice = confirmUndoDialog.returnValue;
  confirmUndoDialog.returnValue = '';
  if (choice !== 'confirm' || isBusy) return;

  const snap = getSelectedSnapshot();
  if (!snap) return;

  const btn = el('btnUndo');
  isBusy = true;
  btn.disabled = true;
  el('btnApply').disabled = true;
  el('btnApplyInline').disabled = true;
  btn.textContent = t('btnUndoing', {}, currentLang);
  try {
    setStatusKey('statusUndoing', {}, 'loading');
    await restoreSnapshotById(snap.id, currentSettings?.uiLanguage);
    clearPreview();
    await scanBookmarks();
    setStatusKey('statusUndoDone', {}, 'ok');
  } catch (err) {
    setStatusKey('statusUndoFail', { err: err.message }, 'err');
  } finally {
    isBusy = false;
    btn.textContent = t('btnUndo', {}, currentLang);
    await refreshHeaderAndSnapshot();
  }
});

// Keep stats fresh if bookmarks are changed outside the extension
function scheduleExternalBookmarkRefresh() {
  if (isBusy) return;
  clearTimeout(bookmarkRefreshTimer);
  bookmarkRefreshTimer = setTimeout(async () => {
    if (isBusy) return;
    try {
      await scanBookmarks();
      if (currentPlan) {
        setStatusKey('statusBookmarksChanged', {}, 'info');
      }
    } catch {
      // Ignore transient errors while Chrome syncs
    }
  }, 450);
}

for (const evt of [
  chrome.bookmarks?.onCreated,
  chrome.bookmarks?.onRemoved,
  chrome.bookmarks?.onMoved,
  chrome.bookmarks?.onChanged,
]) {
  evt?.addListener?.(scheduleExternalBookmarkRefresh);
}

chrome.storage.onChanged.addListener(async (changes, areaName) => {
  if (areaName !== 'local') return;
  if (
    changes[STORAGE_KEYS.SETTINGS] ||
    changes[STORAGE_KEYS.SNAPSHOT] ||
    changes[STORAGE_KEYS.SNAPSHOT_HISTORY]
  ) {
    const prevSettings = changes[STORAGE_KEYS.SETTINGS]?.oldValue;
    const nextSettings = changes[STORAGE_KEYS.SETTINGS]?.newValue;
    await refreshHeaderAndSnapshot();
    if (changes[STORAGE_KEYS.SETTINGS]) {
      const scopeChanged =
        prevSettings &&
        nextSettings &&
        (prevSettings.scopeMode !== nextSettings.scopeMode ||
          prevSettings.recentDays !== nextSettings.recentDays ||
          prevSettings.includeRootLoose !== nextSettings.includeRootLoose ||
          prevSettings.includeOtherBookmarks !== nextSettings.includeOtherBookmarks ||
          prevSettings.includeArchived !== nextSettings.includeArchived ||
          prevSettings.extractFrequent !== nextSettings.extractFrequent ||
          prevSettings.frequentDays !== nextSettings.frequentDays ||
          prevSettings.frequentMaxCount !== nextSettings.frequentMaxCount ||
          prevSettings.archiveFolderName !== nextSettings.archiveFolderName ||
          prevSettings.deduplicateArchive !== nextSettings.deduplicateArchive);
      await scanBookmarks();
      if (scopeChanged) {
        clearPreview();
      } else if (currentPlan) {
        renderPreview(currentPlan, { preserveOpen: true });
      }
      if (lastStatusSpec) {
        setStatusKey(lastStatusSpec.key, lastStatusSpec.vars, lastStatusSpec.kind);
      }
    }
  }
});

(async () => {
  builtInStatus = await checkBuiltInAiAvailability();
  await refreshHeaderAndSnapshot();
  setStatusKey('statusReady', {}, 'info');
  await scanBookmarks();
})();
