/**
 * Google Form Integration for Ghost (shoji theme)
 *
 * Detects bookmark cards containing Google Form links and transforms them
 * into styled, themed forms. Supports multi-step flows.
 *
 * Usage: Add a bookmark card (URL card) in Ghost editor with a Google Form link.
 * The bookmark is automatically replaced with a native styled form.
 */
(function () {
  'use strict';

  // Worker API endpoint
  var API_BASE = 'https://rwgps-route-stats.adam-7e5.workers.dev';

  var DEFAULT_SUBMIT_TEXT = 'Submit';
  var LOADING_TEXT = 'Submitting...';

  // Member data (from Ghost)
  var memberData = null;

  /**
   * Detect contact field type from label
   */
  function detectContactFieldType(label) {
    if (!label) return null;
    var lower = label.toLowerCase();
    if (lower.includes('email') || lower.includes('e-mail')) return 'email';
    if (lower.includes('first') && (lower.includes('name') || lower === 'first')) return 'firstName';
    if (lower.includes('last') && (lower.includes('name') || lower === 'last')) return 'lastName';
    if (lower.includes('surname') || lower.includes('family name')) return 'lastName';
    return null;
  }

  /**
   * Parse member name into first/last
   */
  function parseMemberName(fullName) {
    if (!fullName) return { firstName: '', lastName: '' };
    var parts = fullName.trim().split(/\s+/);
    if (parts.length <= 1) return { firstName: parts[0] || '', lastName: '' };
    return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
  }

  /**
   * Get pre-fill value for contact fields
   */
  function getPreFillValue(contactType) {
    if (!memberData) return null;
    if (contactType === 'email') return memberData.email || null;
    if (contactType === 'firstName') return memberData.firstName || null;
    if (contactType === 'lastName') return memberData.lastName || null;
    return null;
  }

  /**
   * Escape HTML to prevent XSS
   */
  function escapeHtml(str) {
    if (!str) return '';
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /**
   * Check if element is a Google Form bookmark card
   */
  function isGoogleFormBookmark(el) {
    if (!el.classList.contains('kg-bookmark-card')) return false;
    var link = el.querySelector('a.kg-bookmark-container');
    if (!link) return false;
    var href = link.getAttribute('href');
    return href && href.includes('docs.google.com/forms');
  }

  /**
   * Extract Google Form URL from a bookmark card
   */
  function extractFormUrl(el) {
    var link = el.querySelector('a.kg-bookmark-container');
    return link ? link.getAttribute('href') : null;
  }

  /**
   * Detect form flows — groups consecutive bookmark cards
   */
  function detectFormFlows(container) {
    var elements = Array.from(container.children);
    var flows = [];
    var currentFlow = null;

    for (var i = 0; i < elements.length; i++) {
      var el = elements[i];
      var isForm = isGoogleFormBookmark(el);
      var isButton = el.classList.contains('kg-button-card');
      var isSeparator = el.classList.contains('kg-divider-card');

      if (isSeparator) {
        if (currentFlow && currentFlow.forms.length > 0) flows.push(currentFlow);
        currentFlow = null;
        continue;
      }

      if (isForm) {
        if (!currentFlow) {
          currentFlow = { forms: [], buttons: [], pendingContent: [] };
        }
        if (currentFlow.forms.length > 0) {
          el.classList.add('gf-hidden');
        }
        currentFlow.forms.push({
          element: el,
          formUrl: extractFormUrl(el),
          formData: null,
          state: 'pending',
        });
      } else if (isButton && currentFlow && currentFlow.forms.length > 0) {
        currentFlow.buttons.push(el);
        el.classList.add('gf-hidden');
      } else if (currentFlow && currentFlow.forms.length > 0) {
        currentFlow.pendingContent.push(el);
        el.classList.add('gf-hidden');
      }
    }

    if (currentFlow && currentFlow.forms.length > 0) flows.push(currentFlow);
    return flows;
  }

  /**
   * Fetch form structure from worker API
   */
  function fetchFormStructure(formUrl) {
    return fetch(API_BASE + '/google-form?url=' + encodeURIComponent(formUrl))
      .then(function (res) {
        if (!res.ok) throw new Error('Failed to fetch form');
        return res.json();
      });
  }

  /**
   * Show skeleton loading state
   */
  function showLoadingState(el) {
    el.classList.add('gf-loading');
    el.innerHTML =
      '<div class="gf-skeleton">' +
      '<div class="skeleton skeleton-title"></div>' +
      '<div class="skeleton skeleton-text"></div>' +
      '<div class="skeleton skeleton-field"></div>' +
      '<div class="skeleton skeleton-field"></div>' +
      '<div class="skeleton skeleton-button"></div>' +
      '</div>';
  }

  /**
   * Show iframe fallback
   */
  function showFallback(el, formUrl) {
    el.classList.remove('gf-loading');
    el.classList.add('gf-fallback');
    var embedUrl = formUrl;
    if (!embedUrl.includes('/viewform')) {
      embedUrl = embedUrl.replace(/\/edit.*$/, '/viewform');
      if (!embedUrl.includes('/viewform')) embedUrl += '/viewform';
    }
    embedUrl += (embedUrl.includes('?') ? '&' : '?') + 'embedded=true';
    el.innerHTML =
      '<div class="gf-fallback-wrap">' +
      '<iframe src="' + escapeHtml(embedUrl) + '" class="gf-iframe" frameborder="0"></iframe>' +
      '</div>';
  }

  /**
   * Build HTML for a single field
   */
  function buildFieldHtml(field) {
    var requiredMark = field.required ? '<span class="gf-required">*</span>' : '';
    var requiredAttr = field.required ? 'required' : '';
    var contactType = detectContactFieldType(field.label);
    var preFillValue = getPreFillValue(contactType);
    var contactAttr = contactType ? ' data-contact-type="' + contactType + '"' : '';
    var valueAttr = preFillValue ? ' value="' + escapeHtml(preFillValue) + '"' : '';
    var inputHtml = '';

    switch (field.type) {
      case 'text':
        var inputType = contactType === 'email' ? 'email' : 'text';
        inputHtml =
          '<input type="' + inputType + '" name="' + escapeHtml(field.id) + '" ' +
          requiredAttr + contactAttr + valueAttr + ' class="gf-input">';
        break;

      case 'textarea':
        inputHtml =
          '<textarea name="' + escapeHtml(field.id) + '" ' +
          requiredAttr + ' class="gf-textarea" rows="4"></textarea>';
        break;

      case 'radio':
        if (field.options && field.options.length) {
          inputHtml = '<div class="gf-radio-group">' +
            field.options.map(function (opt) {
              return '<label class="gf-radio-label">' +
                '<input type="radio" name="' + escapeHtml(field.id) + '" value="' + escapeHtml(opt) + '" ' +
                requiredAttr + ' class="gf-radio">' +
                '<span class="gf-radio-text">' + escapeHtml(opt) + '</span></label>';
            }).join('') + '</div>';
        }
        break;

      case 'checkbox':
        if (field.options && field.options.length) {
          inputHtml = '<div class="gf-checkbox-group">' +
            field.options.map(function (opt) {
              return '<label class="gf-checkbox-label">' +
                '<input type="checkbox" name="' + escapeHtml(field.id) + '" value="' + escapeHtml(opt) + '" ' +
                'class="gf-checkbox">' +
                '<span class="gf-checkbox-text">' + escapeHtml(opt) + '</span></label>';
            }).join('') + '</div>';
        }
        break;

      case 'dropdown':
        if (field.options && field.options.length) {
          inputHtml =
            '<select name="' + escapeHtml(field.id) + '" ' + requiredAttr + ' class="gf-select">' +
            '<option value="">Select...</option>' +
            field.options.map(function (opt) {
              return '<option value="' + escapeHtml(opt) + '">' + escapeHtml(opt) + '</option>';
            }).join('') + '</select>';
        }
        break;

      case 'date':
        inputHtml = '<input type="date" name="' + escapeHtml(field.id) + '" ' +
          requiredAttr + ' class="gf-input gf-date">';
        break;

      case 'time':
        inputHtml = '<input type="time" name="' + escapeHtml(field.id) + '" ' +
          requiredAttr + ' class="gf-input gf-time">';
        break;

      default:
        inputHtml = '<input type="text" name="' + escapeHtml(field.id) + '" ' +
          requiredAttr + ' class="gf-input">';
    }

    return '<div class="gf-field" data-type="' + field.type + '">' +
      '<label class="gf-label">' + escapeHtml(field.label) + ' ' + requiredMark + '</label>' +
      (field.description ? '<p class="gf-field-desc">' + escapeHtml(field.description) + '</p>' : '') +
      inputHtml + '</div>';
  }

  /**
   * Render a form step
   */
  function renderFormStep(flow, stepIndex, isMultiStep, totalForms) {
    var step = flow.forms[stepIndex];
    var el = step.element;
    var data = step.formData;

    if (!data) { showFallback(el, step.formUrl); return; }

    el.classList.remove('gf-hidden', 'gf-loading');
    el.classList.add('gf-card', 'gf-card--active');

    var progressHtml = isMultiStep
      ? '<div class="gf-progress">Step ' + (stepIndex + 1) + ' of ' + totalForms + '</div>'
      : '';

    var fieldsHtml = data.fields.map(buildFieldHtml).join('');

    el.innerHTML =
      progressHtml +
      '<form class="gf-form" novalidate>' +
      '<div class="gf-header">' +
      '<h3 class="gf-title">' + escapeHtml(data.title) + '</h3>' +
      (data.description ? '<p class="gf-description">' + escapeHtml(data.description) + '</p>' : '') +
      '</div>' +
      '<div class="gf-fields">' + fieldsHtml + '</div>' +
      '<div class="gf-submit">' +
      '<button type="submit" class="gf-btn"><span class="gf-btn-text">' + DEFAULT_SUBMIT_TEXT + '</span></button>' +
      '</div></form>';

    var form = el.querySelector('form');
    setupSubmission(form, data.submitUrl, flow, stepIndex);
  }

  /**
   * Submit form data directly to Google Forms (no-cors)
   */
  function setupSubmission(form, submitUrl, flow, stepIndex) {
    var submitBtn = form.querySelector('.gf-btn');
    var btnText = submitBtn ? submitBtn.querySelector('.gf-btn-text') : null;

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      if (!form.checkValidity()) { form.reportValidity(); return; }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add('loading');
        if (btnText) btnText.textContent = LOADING_TEXT;
      }

      // Build URLSearchParams for Google formResponse
      var formData = new FormData(form);
      var params = new URLSearchParams();
      for (var pair of formData.entries()) {
        params.append(pair[0], pair[1]);
      }

      // Submit directly to Google Forms (no-cors, fire-and-forget)
      fetch(submitUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      })
        .then(function () {
          completeStep(flow, stepIndex);
        })
        .catch(function (err) {
          console.error('Form submission failed:', err);
          if (submitBtn) {
            submitBtn.classList.remove('loading');
            submitBtn.classList.add('error');
            if (btnText) btnText.textContent = 'Error - try again';
            setTimeout(function () {
              submitBtn.disabled = false;
              submitBtn.classList.remove('error');
              if (btnText) btnText.textContent = DEFAULT_SUBMIT_TEXT;
            }, 3000);
          }
        });
    });
  }

  /**
   * Complete a step and show next or completion
   */
  function completeStep(flow, stepIndex) {
    var step = flow.forms[stepIndex];
    var totalForms = flow.forms.length;
    var isMultiStep = totalForms > 1 || flow.buttons.length > 0;
    var hasNext = stepIndex < totalForms - 1;
    var title = step.formData ? step.formData.title : 'Form';

    step.state = 'completed';
    renderCompletedCard(step.element, stepIndex + 1, title, isMultiStep);

    // Reveal pending content between this and next form
    if (flow.pendingContent && flow.pendingContent.length > 0 && !hasNext) {
      flow.pendingContent.forEach(function (el) { el.classList.remove('gf-hidden'); });
    }

    if (hasNext) {
      var next = flow.forms[stepIndex + 1];
      next.state = 'active';
      renderFormStep(flow, stepIndex + 1, isMultiStep, totalForms);
    } else if (flow.buttons.length > 0) {
      flow.buttons.forEach(function (el) { el.classList.remove('gf-hidden'); });
    }
  }

  /**
   * Render completed card
   */
  function renderCompletedCard(el, stepNumber, title, isMultiStep) {
    el.classList.remove('gf-card--active');
    el.classList.add('gf-card--completed');
    var label = isMultiStep ? 'Step ' + stepNumber + ' complete' : 'Complete';
    el.innerHTML =
      '<div class="gf-completed">' +
      '<div class="gf-completed-icon">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
      '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>' +
      '<polyline points="22 4 12 14.01 9 11.01"/></svg></div>' +
      '<div class="gf-completed-info">' +
      '<span class="gf-completed-step">' + escapeHtml(label) + '</span>' +
      '<span class="gf-completed-title">' + escapeHtml(title) + '</span>' +
      '</div></div>';
  }

  /**
   * Initialize a flow
   */
  function initializeFlow(flow) {
    var totalForms = flow.forms.length;
    var isMultiStep = totalForms > 1 || flow.buttons.length > 0;

    flow.forms[0].state = 'active';
    showLoadingState(flow.forms[0].element);

    // Fetch all form structures in parallel
    Promise.all(
      flow.forms.map(function (step) { return fetchFormStructure(step.formUrl); })
    )
      .then(function (results) {
        results.forEach(function (data, i) { flow.forms[i].formData = data; });
        renderFormStep(flow, 0, isMultiStep, totalForms);
      })
      .catch(function (err) {
        console.error('Failed to load form flow:', err);
        showFallback(flow.forms[0].element, flow.forms[0].formUrl);
      });
  }

  /**
   * Main init — find all Google Form bookmarks and transform them
   */
  function init() {
    // Look for form bookmarks inside post/page content
    var contentEl = document.querySelector('.post-content') || document.querySelector('.gh-content');
    if (!contentEl) return;

    // Check if any Google Form bookmarks exist
    var bookmarks = contentEl.querySelectorAll('.kg-bookmark-card');
    var hasGoogleForm = false;
    for (var i = 0; i < bookmarks.length; i++) {
      if (isGoogleFormBookmark(bookmarks[i])) { hasGoogleForm = true; break; }
    }
    if (!hasGoogleForm) return;

    // Read Ghost member data from server-rendered data attributes
    if (contentEl.dataset.memberEmail) {
      var nameParts = parseMemberName(contentEl.dataset.memberName);
      memberData = {
        email: contentEl.dataset.memberEmail,
        firstName: nameParts.firstName,
        lastName: nameParts.lastName,
      };
    }

    var flows = detectFormFlows(contentEl);
    flows.forEach(initializeFlow);
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
