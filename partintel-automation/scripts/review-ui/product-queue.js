(function () {
  var state = {
    page: 1,
    selectedId: null,
    queue: null,
    pendingConfirm: null
  };

  function helpers() { return window.PartIntelReview; }
  function $(id) { return document.getElementById(id); }

  function query() {
    return {
      name: $('productFilterName').value,
      verificationStatus: $('productFilterStatus').value,
      pendingOnly: $('productPendingOnly').checked,
      includeDemo: $('productIncludeDemo').checked,
      page: state.page,
      pageSize: 10
    };
  }

  function queryString(filter) {
    return Object.keys(filter).map(function (key) {
      return encodeURIComponent(key) + '=' + encodeURIComponent(filter[key]);
    }).join('&');
  }

  function renderCards(counts) {
    var cards = [
      ['Pending Products', counts.pendingReview, 'Canonical products awaiting review'],
      ['Verified Products', counts.verifiedProducts, 'Human-verified products'],
      ['Rejected Products', counts.rejectedProducts, 'Human-rejected products'],
      ['Spec Conflicts', counts.conflictingSpecifications, 'Conflicting specification matches'],
      ['Unknown Rights', counts.unknownRights, 'Listings blocked from commercial export']
    ];
    $('productSummaryCards').innerHTML = cards.map(function (card) {
      return '<article class="card"><div class="label">' + helpers().escapeHtml(card[0]) + '</div>' +
        '<div class="value">' + helpers().escapeHtml(card[1]) + '</div>' +
        '<div class="hint">' + helpers().escapeHtml(card[2]) + '</div></article>';
    }).join('');
  }

  function renderTable(data) {
    var rows = data.rows || [];
    $('productResultMeta').textContent = data.total + ' matching product' + (data.total === 1 ? '' : 's');
    $('productPageLabel').textContent = 'Page ' + data.page + ' of ' + data.totalPages;
    $('productPrevPage').disabled = data.page <= 1;
    $('productNextPage').disabled = data.page >= data.totalPages;
    if (!rows.length) {
      $('productRows').innerHTML = '<tr><td colspan="6">No catalog products match the current filters. Import an authorized catalog to populate this queue.</td></tr>';
      return;
    }
    $('productRows').innerHTML = rows.map(function (row) {
      var selected = row.canonicalProductId === state.selectedId ? ' selected' : '';
      return '<tr class="' + selected + '" data-product-id="' + helpers().escapeHtml(row.canonicalProductId) + '">' +
        '<td>' + helpers().escapeHtml(row.manufacturer) + '</td>' +
        '<td>' + helpers().escapeHtml(row.manufacturerPartNumber) + '</td>' +
        '<td>' + helpers().escapeHtml(row.category) + '</td>' +
        '<td>' + helpers().escapeHtml(row.listingCount) + '</td>' +
        '<td>' + helpers().badge(row.isDemo ? 'DEMONSTRATION' : row.verificationStatus) + '</td>' +
        '<td><button type="button" data-open-product="' + helpers().escapeHtml(row.canonicalProductId) + '">Open</button></td>' +
        '</tr>';
    }).join('');
  }

  function kv(pairs) {
    return '<dl class="kv">' + pairs.map(function (pair) {
      return '<dt>' + helpers().escapeHtml(pair[0]) + '</dt><dd>' + helpers().escapeHtml(pair[1]) + '</dd>';
    }).join('') + '</dl>';
  }

  function renderDetail(detail) {
    helpers().show($('productDetailEmpty'), false);
    helpers().show($('productDetailContent'), true);
    var listings = (detail.listings || []).map(function (item) {
      return '<article class="source-card"><strong>' + helpers().escapeHtml(item.listingId) + '</strong>' +
        '<div>Supplier: ' + helpers().escapeHtml(item.supplierId) + '</div>' +
        '<div>SKU: ' + helpers().escapeHtml(item.supplierSku) + '</div>' +
        '<div>Original manufacturer: ' + helpers().escapeHtml(item.manufacturerOriginal) + '</div>' +
        '<div>Original part number: ' + helpers().escapeHtml(item.manufacturerPartNumberOriginal) + '</div>' +
        '<div>Description: ' + helpers().escapeHtml(item.descriptionOriginal) + '</div>' +
        '<div>Rights: ' + helpers().escapeHtml(item.sourceClassification) + '</div></article>';
    }).join('') || '<p>Not available</p>';
    var offers = (detail.offers || []).map(function (item) {
      return '<article class="source-card"><strong>' + helpers().escapeHtml(item.supplierSku) + '</strong>' +
        '<div>Price: ' + helpers().escapeHtml(item.unitPrice) + ' ' + helpers().escapeHtml(item.currency) + '</div>' +
        '<div>Quantity: ' + helpers().escapeHtml(item.quantityAvailable) + '</div>' +
        '<div>Stock: ' + helpers().escapeHtml(item.stockStatus) + '</div>' +
        '<div>Shipping: ' + helpers().escapeHtml(item.shippingEstimate) + '</div>' +
        '<div>Freshness: ' + helpers().escapeHtml(item.freshness) + (item.presentedAsCurrent ? '' : ' · not presented as current') + '</div></article>';
    }).join('') || '<p>Not available</p>';
    var matches = (detail.matches || []).map(function (item) {
      return '<div class="check-item' + (item.classification === 'CONFLICTING_SPECIFICATIONS' ? ' flagged' : '') + '">' +
        helpers().escapeHtml(item.classification) + ' · compatibility certified: no</div>';
    }).join('') || '<p>No cross-supplier matches recorded.</p>';
    var history = (detail.history || []).map(function (item) {
      return '<article class="history-item"><div><strong>' + helpers().escapeHtml(item.reviewAction) + '</strong> · ' +
        helpers().escapeHtml(item.reviewedAt) + '</div><div>Reviewer: ' + helpers().escapeHtml(item.reviewer) +
        '</div><div>Notes: ' + helpers().escapeHtml(item.reviewNotes) + '</div></article>';
    }).join('') || '<p>No review history yet.</p>';

    $('productDetailContent').innerHTML =
      '<div class="quick-nav">' +
        '<button type="button" class="ghost" id="prevProduct">Previous Product</button>' +
        '<button type="button" class="ghost" id="nextProduct">Next Product</button>' +
      '</div>' +
      '<h2>' + helpers().escapeHtml(detail.overview.manufacturer) + ' ' + helpers().escapeHtml(detail.overview.manufacturerPartNumber) +
        ' ' + helpers().badge(detail.verificationStatus) + '</h2>' +
      (detail.isDemo ? '<p class="message">Demonstration product. Commercial verification is not allowed.</p>' : '') +
      '<section class="review-box">' +
        '<h2>Product review controls</h2>' +
        '<label for="productReviewNotes">Review notes</label>' +
        '<textarea id="productReviewNotes" rows="2"></textarea>' +
        '<label><input id="productEvidenceAck" type="checkbox"> I reviewed the source documents and specifications</label>' +
        '<div class="review-actions">' +
          '<button type="button" class="approve" id="productApproveBtn"' + (detail.canCommerciallyVerify ? '' : ' disabled') + '>APPROVE</button>' +
          '<button type="button" class="reject" id="productRejectBtn">REJECT</button>' +
          '<button type="button" id="productResearchBtn">REQUEST MORE RESEARCH</button>' +
          '<button type="button" class="ghost" id="productSaveNotesBtn">SAVE NOTES</button>' +
        '</div>' +
        '<p id="productReviewMessage" class="message" role="status"></p>' +
      '</section>' +
      '<section class="section"><h2>Canonical product</h2>' + kv([
        ['Product ID', detail.canonicalProductId],
        ['Manufacturer', detail.overview.manufacturer],
        ['Part number', detail.overview.manufacturerPartNumber],
        ['Category', detail.overview.category],
        ['Commercial export eligible', detail.commercialExportEligible ? 'Yes' : 'No']
      ]) + '</section>' +
      '<section class="section"><h2>Supplier listings</h2>' + listings + '</section>' +
      '<section class="section"><h2>Supplier offers</h2>' + offers + '</section>' +
      '<section class="section"><h2>Match classifications</h2>' + matches + '</section>' +
      '<section class="section"><h2>Review history</h2>' + history + '</section>' +
      '<section class="section raw-box"><details><summary>Advanced: View Raw JSON</summary><pre>' +
        helpers().escapeHtml(JSON.stringify(detail.raw, null, 2)) + '</pre></details></section>';

    $('prevProduct').onclick = function () { move(-1); };
    $('nextProduct').onclick = function () { move(1); };
    $('productApproveBtn').onclick = function () { startReview('VERIFIED'); };
    $('productRejectBtn').onclick = function () { startReview('REJECTED'); };
    $('productResearchBtn').onclick = function () { submit('REVIEW_REQUIRED', 'REQUEST_ADDITIONAL_RESEARCH', false); };
    $('productSaveNotesBtn').onclick = function () { submit(detail.verificationStatus, 'SAVE_NOTES', false); };
  }

  function setMessage(text, ok) {
    var box = $('productReviewMessage');
    if (!box) return;
    box.textContent = text || '';
    box.className = ok ? 'message ok' : 'message';
  }

  function startReview(status) {
    var notes = ($('productReviewNotes') && $('productReviewNotes').value) || '';
    var evidence = $('productEvidenceAck') && $('productEvidenceAck').checked;
    if (status === 'VERIFIED' && !evidence) {
      setMessage('Acknowledge source documents before approval.');
      return;
    }
    if (status === 'REJECTED' && !notes.trim()) {
      setMessage('Review notes are required for rejection.');
      return;
    }
    state.pendingConfirm = { status: status };
    $('confirmTitle').textContent = status === 'VERIFIED' ? 'Confirm product approval' : 'Confirm product rejection';
    $('confirmText').textContent = status === 'VERIFIED'
      ? 'Approve this product as VERIFIED? This does not certify compatibility or publish a listing.'
      : 'Reject this product record? Rejection notes will be stored in the audit history.';
    helpers().show($('confirmModal'), true);
    window.PartIntelProductConfirm = function () {
      var pending = state.pendingConfirm;
      state.pendingConfirm = null;
      helpers().show($('confirmModal'), false);
      if (pending) submit(pending.status, pending.status, true);
    };
  }

  function submit(status, action, confirmed) {
    if (!state.selectedId) return;
    helpers().api('/api/product-review', {
      method: 'POST',
      body: {
        canonicalProductId: state.selectedId,
        status: status,
        reviewAction: action || status,
        reviewNotes: $('productReviewNotes') ? $('productReviewNotes').value : '',
        sourceEvidenceReviewed: Boolean($('productEvidenceAck') && $('productEvidenceAck').checked),
        confirmAction: confirmed === true,
        submissionId: helpers().submissionId()
      }
    }).then(function (data) {
      if (!data.ok) {
        setMessage(data.error || 'Product review could not be saved.');
        return;
      }
      setMessage('Saved ' + data.product.verificationStatus, true);
      loadQueue().then(function () { openProduct(state.selectedId); });
    });
  }

  function openProduct(id) {
    if (!id) return;
    state.selectedId = id;
    return helpers().api('/api/product?id=' + encodeURIComponent(id)).then(function (data) {
      if (data.error) return;
      renderDetail(data);
      if (state.queue) renderTable(state.queue);
    });
  }

  function move(step) {
    var ids = (state.queue && state.queue.productIds) || [];
    var index = ids.indexOf(state.selectedId);
    var target = ids[index + step];
    if (target) openProduct(target);
  }

  function loadQueue() {
    return helpers().api('/api/products?' + queryString(query())).then(function (data) {
      if (data._status === 401) return;
      state.queue = data;
      renderCards(data.counts || {});
      renderTable(data);
    });
  }

  function showSupplier() {
    $('supplierQueueTab').classList.add('active');
    $('productQueueTab').classList.remove('active');
    helpers().show($('supplierWorkspace'), true);
    helpers().show($('productWorkspace'), false);
    helpers().show(document.querySelector('#appView > .toolbar'), true);
    helpers().show($('summaryCards'), true);
    helpers().show($('demoCounts'), true);
  }

  function showProducts() {
    $('productQueueTab').classList.add('active');
    $('supplierQueueTab').classList.remove('active');
    helpers().show($('supplierWorkspace'), false);
    helpers().show($('productWorkspace'), true);
    helpers().show(document.querySelector('#appView > .toolbar'), false);
    helpers().show($('summaryCards'), false);
    helpers().show($('demoCounts'), false);
    loadQueue();
  }

  $('supplierQueueTab').addEventListener('click', showSupplier);
  $('productQueueTab').addEventListener('click', showProducts);
  $('applyProductFilters').addEventListener('click', function () {
    state.page = 1;
    loadQueue();
  });
  $('productPrevPage').addEventListener('click', function () {
    if (state.page > 1) {
      state.page -= 1;
      loadQueue();
    }
  });
  $('productNextPage').addEventListener('click', function () {
    state.page += 1;
    loadQueue();
  });
  $('productRows').addEventListener('click', function (event) {
    var id = event.target.getAttribute('data-open-product') ||
      (event.target.closest('tr') && event.target.closest('tr').getAttribute('data-product-id'));
    if (id) openProduct(id);
  });
})();
