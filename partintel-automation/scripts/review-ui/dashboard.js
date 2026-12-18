(function () {
  var state = {
    csrfToken: '',
    reviewer: '',
    filter: defaultFilter(),
    dashboard: null,
    selectedId: null,
    detail: null,
    quickMode: false,
    pendingConfirm: null
  };

  function defaultFilter() {
    return {
      includeDemo: false,
      pendingOnly: true,
      name: '',
      city: '',
      category: 'all',
      verificationStatus: 'all',
      dataOrigin: 'all',
      duplicateStatus: 'all',
      minQuality: '',
      sortBy: 'researchPriorityScore',
      sortDir: 'desc',
      page: 1,
      pageSize: 10
    };
  }

  function $(id) { return document.getElementById(id); }

  function show(el, on) {
    if (!el) return;
    if (on) el.classList.remove('hidden');
    else el.classList.add('hidden');
  }

  function setMessage(text, ok) {
    var box = $('reviewMessage');
    if (!box) return;
    box.textContent = text || '';
    box.className = ok ? 'message ok' : 'message';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function api(path, options) {
    var opts = options || {};
    var headers = { 'Accept': 'application/json' };
    if (opts.body) headers['Content-Type'] = 'application/json';
    if (opts.method && opts.method !== 'GET') headers['X-CSRF-Token'] = state.csrfToken;
    return fetch(path, {
      method: opts.method || 'GET',
      headers: headers,
      credentials: 'same-origin',
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.json().then(function (data) {
        data._status = res.status;
        return data;
      });
    });
  }

  function queryString(filter) {
    var params = [];
    Object.keys(filter).forEach(function (key) {
      params.push(encodeURIComponent(key) + '=' + encodeURIComponent(filter[key]));
    });
    return params.join('&');
  }

  function persistFilters() {
    try { sessionStorage.setItem('partintelReviewFilter', JSON.stringify(state.filter)); } catch (err) {}
  }

  function restoreFilters() {
    try {
      var raw = sessionStorage.getItem('partintelReviewFilter');
      if (raw) state.filter = Object.assign(defaultFilter(), JSON.parse(raw));
    } catch (err) {}
  }

  function readFiltersFromForm() {
    state.filter.name = $('filterName').value;
    state.filter.city = $('filterCity').value;
    state.filter.category = $('filterCategory').value;
    state.filter.verificationStatus = $('filterStatus').value;
    state.filter.dataOrigin = $('filterOrigin').value;
    state.filter.duplicateStatus = $('filterDuplicate').value;
    state.filter.minQuality = $('filterQuality').value;
    state.filter.sortBy = $('sortBy').value;
    state.filter.sortDir = $('sortDir').value;
    state.filter.pendingOnly = $('pendingOnly').checked;
    state.filter.includeDemo = $('includeDemo').checked;
  }

  function writeFiltersToForm() {
    $('filterName').value = state.filter.name || '';
    $('filterCity').value = state.filter.city || '';
    $('filterCategory').value = state.filter.category || 'all';
    $('filterStatus').value = state.filter.verificationStatus || 'all';
    $('filterOrigin').value = state.filter.dataOrigin || 'all';
    $('filterDuplicate').value = state.filter.duplicateStatus || 'all';
    $('filterQuality').value = state.filter.minQuality || '';
    $('sortBy').value = state.filter.sortBy || 'researchPriorityScore';
    $('sortDir').value = state.filter.sortDir || 'desc';
    $('pendingOnly').checked = state.filter.pendingOnly !== false;
    $('includeDemo').checked = Boolean(state.filter.includeDemo);
  }

  function qualityCell(score) {
    if (score === null || score === undefined || score === '') {
      return '<div class="quality">Not available<div class="muted">Data quality, not reliability</div></div>';
    }
    var width = Math.max(0, Math.min(100, Number(score) || 0));
    return '<div class="quality"><strong>' + escapeHtml(score) + '</strong>' +
      '<div class="quality-bar" aria-hidden="true"><span style="width:' + width + '%"></span></div>' +
      '<div class="muted">Data quality, not reliability</div></div>';
  }

  function badge(label) {
    var safe = escapeHtml(label || 'UNVERIFIED');
    return '<span class="badge ' + safe + '">' + safe + '</span>';
  }

  function renderCards(counts) {
    var demo = counts.demonstration || {};
    var cards = [
      ['Pending Review', counts.pendingReview, 'Real suppliers awaiting review'],
      ['Verified Suppliers', counts.verifiedSuppliers, 'Human-verified real suppliers'],
      ['Rejected Suppliers', counts.rejectedSuppliers, 'Human-rejected real suppliers'],
      ['Duplicate Candidates', counts.duplicateCandidates, 'Real records flagged DUPLICATE'],
      ['Missing Information', counts.missingInformation, 'Real records missing website, address, or contact']
    ];
    $('summaryCards').innerHTML = cards.map(function (card) {
      return '<article class="card"><div class="label">' + escapeHtml(card[0]) + '</div>' +
        '<div class="value">' + escapeHtml(card[1]) + '</div>' +
        '<div class="hint">' + escapeHtml(card[2]) + '</div></article>';
    }).join('');
    $('demoCounts').textContent = 'Demonstration records: ' + (demo.total || 0) +
      ' total, ' + (demo.pendingReview || 0) + ' pending, ' +
      (demo.duplicateCandidates || 0) + ' duplicate, ' +
      (demo.missingInformation || 0) + ' missing information. Demonstration records are excluded from the cards above.';
  }

  function renderTable(data) {
    var rows = data.rows || [];
    $('resultMeta').textContent = data.total + ' matching supplier' + (data.total === 1 ? '' : 's') +
      (state.filter.includeDemo ? ' including demonstration records' : ' · demonstration records hidden');
    $('pageLabel').textContent = 'Page ' + data.page + ' of ' + data.totalPages;
    $('prevPage').disabled = data.page <= 1;
    $('nextPage').disabled = data.page >= data.totalPages;
    if (!rows.length) {
      $('queueRows').innerHTML = '<tr><td colspan="9">No suppliers match the current filters.</td></tr>';
      return;
    }
    $('queueRows').innerHTML = rows.map(function (row) {
      var selected = row.candidateId === state.selectedId ? ' selected' : '';
      var demo = row.isDemo ? ' demo-row' : '';
      return '<tr class="' + selected + demo + '" data-id="' + escapeHtml(row.candidateId) + '">' +
        '<td><div class="supplier-name">' + escapeHtml(row.companyName) + '</div>' +
        '<div class="muted">' + escapeHtml(row.candidateId) + '</div>' +
        (row.isDemo ? '<div>' + badge('DEMONSTRATION') + '</div>' : '<div class="muted">' + escapeHtml(row.originLabel) + '</div>') +
        '</td>' +
        '<td class="location">' + escapeHtml(row.location) + '</td>' +
        '<td>' + escapeHtml(row.productCategory) + '</td>' +
        '<td>' + qualityCell(row.dataQualityScore) + '</td>' +
        '<td>' + badge(row.isDemo ? 'DEMONSTRATION' : row.verificationStatus) +
        (row.isDemo ? '<div class="muted">' + escapeHtml(row.verificationStatus) + '</div>' : '') + '</td>' +
        '<td class="optional">' + escapeHtml(row.researchPriorityScore == null ? 'Not available' : row.researchPriorityScore) + '</td>' +
        '<td class="optional">' + escapeHtml(row.duplicateStatus) + '</td>' +
        '<td class="optional">' + escapeHtml(row.lastUpdated) + '</td>' +
        '<td><button type="button" data-open="' + escapeHtml(row.candidateId) + '">Open</button></td>' +
        '</tr>';
    }).join('');
  }

  function kv(pairs) {
    return '<dl class="kv">' + pairs.map(function (pair) {
      var value = pair[1];
      if (pair[2]) {
        value = '<a href="' + escapeHtml(pair[2]) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(pair[1]) + '</a>';
      } else {
        value = escapeHtml(value);
      }
      return '<dt>' + escapeHtml(pair[0]) + '</dt><dd>' + value + '</dd>';
    }).join('') + '</dl>';
  }

  function renderDetail(detail) {
    state.detail = detail;
    show($('detailEmpty'), false);
    show($('detailContent'), true);
    var overview = detail.overview;
    var metadata = detail.metadata;
    var related = metadata.relatedBranch || {};
    var sources = detail.sources || [];
    var provenance = detail.provenance || [];
    var history = detail.history || [];
    var checklist = detail.checklist || [];
    var neighbor = neighborState();

    var sourceHtml = sources.length ? sources.map(function (source) {
      var link = source.url
        ? '<a href="' + escapeHtml(source.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(source.urlLabel) + '</a>'
        : escapeHtml(source.urlLabel || 'Not available');
      return '<article class="source-card"><strong>' + escapeHtml(source.title) + '</strong>' +
        '<div>Provider: ' + escapeHtml(source.provider) + '</div>' +
        '<div>URL: ' + link + '</div>' +
        '<div>Retrieved: ' + escapeHtml(source.retrievedAt) + '</div>' +
        '<div>Fields supported: ' + escapeHtml(source.fieldsSupported) + '</div></article>';
    }).join('') : '<p>Not available</p>';

    var provHtml = '<table class="prov-table"><thead><tr><th>Field</th><th>Current value</th><th>Source</th><th>Status</th></tr></thead><tbody>' +
      provenance.map(function (row) {
        var cls = row.conflicting ? 'conflict' : (row.missing ? 'missing' : '');
        return '<tr><td>' + escapeHtml(row.fieldName) + '</td><td class="' + cls + '">' + escapeHtml(row.currentValue) +
          '</td><td>' + escapeHtml(row.source) + '</td><td>' + escapeHtml(row.verificationStatus) + '</td></tr>';
      }).join('') + '</tbody></table>';

    var historyHtml = history.length ? history.map(function (item) {
      return '<article class="history-item"><div><strong>' + escapeHtml(item.reviewAction) + '</strong> · ' +
        escapeHtml(item.reviewedAt) + '</div><div>Reviewer: ' + escapeHtml(item.reviewer) + '</div>' +
        '<div>Notes: ' + escapeHtml(item.reviewNotes) + '</div>' +
        '<div>Approved fields: ' + escapeHtml(item.fieldsApproved) + '</div></article>';
    }).join('') : '<p>No review history yet.</p>';

    var checks = checklist.map(function (item) {
      return '<div class="check-item' + (item.flagged ? ' flagged' : '') + '">' +
        (item.flagged ? 'Needs attention: ' : 'Clear: ') + escapeHtml(item.label) + '</div>';
    }).join('');

    var approvals = provenance.filter(function (row) { return row.approvable; }).map(function (row) {
      return '<label><input type="checkbox" class="field-approve" value="' + escapeHtml(row.fieldName) + '"> ' +
        escapeHtml(row.fieldName) + '</label>';
    }).join('') || '<span class="muted">No present fields are available for field-level approval.</span>';

    var demoBlock = detail.isDemo
      ? '<p class="message">Demonstration record. Commercial verification is not allowed.</p>'
      : '';

    $('detailContent').innerHTML =
      '<div class="quick-nav">' +
        '<button type="button" class="ghost" id="prevSupplier">Previous Supplier</button>' +
        '<button type="button" class="ghost" id="nextSupplierBtn">Next Supplier</button>' +
        '<button type="button" class="ghost" id="returnQueue">Return to Queue</button>' +
        '<span class="muted">' + (neighbor.position ? ('Record ' + neighbor.position + ' of ' + neighbor.total) : '') + '</span>' +
      '</div>' +
      '<h2>' + escapeHtml(overview.companyName) + ' ' + badge(detail.statusLabel) + '</h2>' +
      '<p class="muted">' + escapeHtml(detail.originLabel) + ' · ' + escapeHtml(detail.candidateId) + '</p>' +
      demoBlock +
      '<section class="review-box">' +
        '<h2>Review controls</h2>' +
        '<label for="reviewNotes">Review notes</label>' +
        '<textarea id="reviewNotes" rows="2"></textarea>' +
        '<div class="field-approvals">' + approvals + '</div>' +
        '<label><input id="evidenceAck" type="checkbox"> I reviewed the source evidence</label>' +
        '<div class="review-actions">' +
          '<button type="button" class="approve" id="approveBtn"' + (detail.canCommerciallyVerify ? '' : ' disabled') + '>APPROVE</button>' +
          '<button type="button" class="reject" id="rejectBtn">REJECT</button>' +
          '<button type="button" id="researchBtn">REQUEST MORE RESEARCH</button>' +
          '<button type="button" class="ghost" id="saveNotesBtn">SAVE NOTES</button>' +
          '<button type="button" class="ghost" id="nextSupplierAction">NEXT SUPPLIER</button>' +
        '</div>' +
        '<p id="reviewMessage" class="message" role="status"></p>' +
      '</section>' +
      '<section class="section"><h2>Review checklist</h2>' + checks + '</section>' +
      '<section class="section"><h2>A. Supplier overview</h2>' + kv([
        ['Company name', overview.companyName],
        ['Website', overview.website, overview.websiteUrl],
        ['Business address', overview.streetAddress],
        ['City', overview.city],
        ['State', overview.state],
        ['Postal code', overview.postalCode],
        ['Phone', overview.publicBusinessPhone],
        ['Email', overview.publicBusinessEmail],
        ['Product categories', overview.productCategories],
        ['Supplier specialization', overview.supplierSpecialization]
      ]) + '</section>' +
      '<section class="section"><h2>B. Research metadata</h2>' + kv([
        ['Candidate ID', metadata.candidateId],
        ['Source provider', metadata.sourceProvider],
        ['Discovery timestamp', metadata.discoveryTimestamp],
        ['Last verification timestamp', metadata.lastVerificationTimestamp],
        ['Distance from Cleveland', metadata.distanceFromCleveland],
        ['Geographic validation status', metadata.geographicValidationStatus],
        ['Research priority score', metadata.researchPriorityScore],
        ['Data-quality score', metadata.dataQualityScore],
        ['Duplicate status', metadata.duplicateStatus],
        ['Related branch', related.relatedName + ' / ' + related.relatedId]
      ]) + '<p class="quality-note">' + escapeHtml(metadata.dataQualityNote) + '</p></section>' +
      '<section class="section"><h2>C. Source evidence</h2>' + sourceHtml + '</section>' +
      '<section class="section"><h2>D. Field provenance</h2>' + provHtml + '</section>' +
      '<section class="section"><h2>E. Review history</h2>' + historyHtml + '</section>' +
      '<section class="section raw-box"><details><summary>Advanced: View Raw JSON</summary><pre>' +
        escapeHtml(JSON.stringify(detail.raw, null, 2)) + '</pre></details></section>';

    $('prevSupplier').onclick = function () { moveSelection(-1); };
    $('nextSupplierBtn').onclick = function () { moveSelection(1); };
    $('nextSupplierAction').onclick = function () { moveSelection(1); };
    $('returnQueue').onclick = function () {
      state.quickMode = false;
      $('detailPane').scrollIntoView({ block: 'nearest' });
    };
    $('approveBtn').onclick = function () { startReview('VERIFIED'); };
    $('rejectBtn').onclick = function () { startReview('REJECTED'); };
    $('researchBtn').onclick = function () { submitReview('REVIEW_REQUIRED', 'REQUEST_ADDITIONAL_RESEARCH', false); };
    $('saveNotesBtn').onclick = function () { submitReview(detail.verificationStatus, 'SAVE_NOTES', false); };
  }

  function neighborState() {
    var ids = (state.dashboard && state.dashboard.candidateIds) || [];
    var index = ids.indexOf(state.selectedId);
    return {
      index: index,
      position: index >= 0 ? index + 1 : 0,
      total: ids.length,
      previousId: index > 0 ? ids[index - 1] : null,
      nextId: index >= 0 && index < ids.length - 1 ? ids[index + 1] : null
    };
  }

  function selectedFields() {
    var boxes = document.querySelectorAll('.field-approve:checked');
    var fields = [];
    for (var i = 0; i < boxes.length; i += 1) fields.push(boxes[i].value);
    return fields;
  }

  function submissionId() {
    return 'sub_' + Date.now() + '_' + Math.random().toString(16).slice(2);
  }

  function startReview(status) {
    var notes = ($('reviewNotes') && $('reviewNotes').value) || '';
    var evidence = $('evidenceAck') && $('evidenceAck').checked;
    if (status === 'VERIFIED' && !evidence) {
      setMessage('Acknowledge source evidence before approval.');
      return;
    }
    if (status === 'REJECTED' && !notes.trim()) {
      setMessage('Review notes are required for rejection.');
      return;
    }
    state.pendingConfirm = { status: status };
    $('confirmTitle').textContent = status === 'VERIFIED' ? 'Confirm approval' : 'Confirm rejection';
    $('confirmText').textContent = status === 'VERIFIED'
      ? 'Approve this supplier as VERIFIED? This does not imply partnership, inventory, or pricing.'
      : 'Reject this supplier record? Rejection notes will be stored in the audit history.';
    show($('confirmModal'), true);
  }

  function submitReview(status, action, confirmed) {
    if (!state.selectedId) return;
    var notesEl = $('reviewNotes');
    var body = {
      candidateId: state.selectedId,
      status: status,
      reviewAction: action || status,
      reviewNotes: notesEl ? notesEl.value : '',
      fieldsApproved: selectedFields(),
      sourceEvidenceReviewed: Boolean($('evidenceAck') && $('evidenceAck').checked),
      confirmAction: confirmed === true,
      submissionId: submissionId()
    };
    api('/api/review', { method: 'POST', body: body }).then(function (data) {
      if (!data.ok) {
        setMessage(data.error || 'Review could not be saved.');
        return;
      }
      setMessage('Saved ' + data.candidate.verificationStatus, true);
      var advance = state.quickMode && action !== 'SAVE_NOTES';
      loadDashboard().then(function () {
        if (advance) moveSelection(1, true);
        else openCandidate(state.selectedId);
      });
    });
  }

  function openCandidate(id) {
    if (!id) {
      setMessage('No additional supplier is available in the current queue.');
      return;
    }
    state.selectedId = id;
    return api('/api/candidate?id=' + encodeURIComponent(id)).then(function (data) {
      if (data.error) {
        setMessage(data.error);
        return;
      }
      renderDetail(data);
      renderTable(state.dashboard);
    });
  }

  function moveSelection(step, silentStay) {
    var neighbor = neighborState();
    var target = step < 0 ? neighbor.previousId : neighbor.nextId;
    if (!target) {
      if (!silentStay) setMessage(step < 0 ? 'This is the first supplier in the current queue.' : 'This is the last supplier in the current queue.');
      if (state.selectedId) openCandidate(state.selectedId);
      return;
    }
    openCandidate(target);
  }

  function loadDashboard() {
    persistFilters();
    return api('/api/dashboard?' + queryString(state.filter)).then(function (data) {
      if (data._status === 401) {
        showApp(false);
        return;
      }
      state.dashboard = data;
      renderCards(data.counts);
      renderTable(data);
    });
  }

  function showApp(authenticated) {
    show($('loginView'), !authenticated);
    show($('appView'), authenticated);
  }

  function boot() {
    restoreFilters();
    writeFiltersToForm();
    api('/api/session').then(function (data) {
      if (!data.authenticated) {
        showApp(false);
        return;
      }
      state.csrfToken = data.csrfToken;
      state.reviewer = data.reviewer;
      $('sessionLabel').textContent = 'Signed in as ' + data.reviewer;
      showApp(true);
      loadDashboard();
    });
  }

  $('loginForm').addEventListener('submit', function (event) {
    event.preventDefault();
    api('/api/login', { method: 'POST', body: { passphrase: $('passphrase').value } }).then(function (data) {
      if (!data.ok) {
        $('loginMessage').textContent = data.error || 'Sign-in failed.';
        return;
      }
      $('passphrase').value = '';
      boot();
    });
  });

  $('logoutBtn').addEventListener('click', function () {
    api('/api/logout', { method: 'POST', body: {} }).then(function () {
      state.csrfToken = '';
      showApp(false);
    });
  });

  $('applyFilters').addEventListener('click', function () {
    readFiltersFromForm();
    state.filter.page = 1;
    loadDashboard();
  });
  $('resetFilters').addEventListener('click', function () {
    state.filter = defaultFilter();
    writeFiltersToForm();
    loadDashboard();
  });
  $('prevPage').addEventListener('click', function () {
    if (state.filter.page > 1) {
      state.filter.page -= 1;
      loadDashboard();
    }
  });
  $('nextPage').addEventListener('click', function () {
    state.filter.page += 1;
    loadDashboard();
  });
  $('quickReviewBtn').addEventListener('click', function () {
    state.quickMode = true;
    readFiltersFromForm();
    state.filter.pendingOnly = true;
    writeFiltersToForm();
    loadDashboard().then(function () {
      var ids = (state.dashboard && state.dashboard.candidateIds) || [];
      if (!ids.length) {
        setMessage('No pending suppliers match the current filters.');
        return;
      }
      openCandidate(ids[0]);
    });
  });
  $('exportBtn').addEventListener('click', function () {
    api('/api/export-approved', { method: 'POST', body: { submissionId: submissionId() } }).then(function (data) {
      alert(data.ok === false ? data.error : ('Approved export count: ' + data.count));
    });
  });
  $('queueRows').addEventListener('click', function (event) {
    var id = event.target.getAttribute('data-open') || (event.target.closest('tr') && event.target.closest('tr').getAttribute('data-id'));
    if (id) openCandidate(id);
  });
  $('confirmCancel').addEventListener('click', function () {
    state.pendingConfirm = null;
    show($('confirmModal'), false);
  });
  $('confirmAccept').addEventListener('click', function () {
    if (window.PartIntelProductConfirm && !$('productWorkspace').classList.contains('hidden')) {
      window.PartIntelProductConfirm();
      return;
    }
    var pending = state.pendingConfirm;
    state.pendingConfirm = null;
    show($('confirmModal'), false);
    if (pending) submitReview(pending.status, pending.status, true);
  });
  window.PartIntelReview = {
    api: api,
    show: show,
    escapeHtml: escapeHtml,
    submissionId: submissionId,
    badge: badge
  };

  boot();
})();
