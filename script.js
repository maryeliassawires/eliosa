/**
 * Eliosa Studio — Interactive Functionality
 */

/**
 * Direct Payhip Checkout Links for Instant Digital Downloads (eliosastudio.com).
 * Paste each live `https://payhip.com/b/...` URL below after creating each product/bundle
 * in Payhip (PDF stamping + unique download-limited links + auto EU/UK VAT via Stripe).
 * NEVER paste private Google Drive download URLs or static redirects in this public file.
 * Any empty slot gracefully routes visitors to the pre-filled Direct Digital Order form.
 */
const DIGITAL_STORE_LINKS = {
  book1: 'https://payhip.com/b/yDAna',   // Peace in the Wild — $12.99
  book2: 'https://payhip.com/b/BFfG0',   // Mount Sinai & Saint Mary — $7.99
  book3: 'https://payhip.com/b/aZ2k9',   // Egypt, Italy & Byzantium — $7.99
  book4: 'https://payhip.com/b/Y8lpr',   // 2027 Daily Quiet Time Journal — $17.99
  book5: 'https://payhip.com/b/dRysP',   // Starry Skies of Scripture (Book 4) — $14.99
  bundle3: 'https://payhip.com/b/wEVt2', // 3-Book Stillness in Color Bundle — $21.99
  bundle4: 'https://payhip.com/b/RahUA', // Complete 4-Book Sanctuary Bundle — $34.99
};

document.addEventListener('DOMContentLoaded', () => {
  // 1. Sticky Navigation on Scroll
  const header = document.querySelector('.site-header');
  window.addEventListener('scroll', () => {
    if (window.scrollY > 30) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
  });

  // 2. Mobile Menu Toggle
  const mobileToggle = document.getElementById('mobileToggle');
  const navMenu = document.getElementById('navMenu');

  if (mobileToggle && navMenu) {
    mobileToggle.addEventListener('click', () => {
      navMenu.classList.toggle('open');
      const isExpanded = navMenu.classList.contains('open');
      mobileToggle.setAttribute('aria-expanded', isExpanded);
    });

    // Close menu when clicking any nav link
    navMenu.querySelectorAll('.nav-link, .nav-cta').forEach(link => {
      link.addEventListener('click', () => {
        navMenu.classList.remove('open');
        mobileToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // 3. Gallery Filtering
  const filterBtns = document.querySelectorAll('.filter-btn');
  const artworkCards = document.querySelectorAll('.artwork-card');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const filter = btn.getAttribute('data-filter');

      artworkCards.forEach(card => {
        const category = card.getAttribute('data-category');
        if (filter === 'all' || category.includes(filter)) {
          card.style.display = 'flex';
          setTimeout(() => {
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
          }, 10);
        } else {
          card.style.opacity = '0';
          card.style.transform = 'translateY(10px)';
          setTimeout(() => {
            card.style.display = 'none';
          }, 200);
        }
      });
    });
  });

  // 4. Artwork Lightbox Modal
  const modal = document.getElementById('artworkModal');
  const modalImg = document.getElementById('modalImg');
  const modalTitle = document.getElementById('modalTitle');
  const modalMeta = document.getElementById('modalMeta');
  const modalClose = document.getElementById('modalClose');
  const modalInquireBtn = document.getElementById('modalInquireBtn');

  let currentArtworkName = '';

  document.querySelectorAll('.view-artwork-trigger').forEach(trigger => {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      const card = trigger.closest('.artwork-card, .process-card');
      if (!card) return;

      const title = card.querySelector('.artwork-title')?.innerText || 'Sacred Study';
      const technique = card.querySelector('.artwork-technique')?.innerText || '';
      const metaTag = card.querySelector('.artwork-meta-tag')?.innerText || 'Eliosa Studio';
      const imgSrc = card.querySelector('.artwork-img')?.getAttribute('src') || '';
      const descEl = card.querySelector('.process-desc');
      const descHtml = descEl ? `<p style="margin-top: 12px; font-size: 0.9rem; color: var(--text-secondary); line-height: 1.6;">${descEl.innerText}</p>` : '';

      currentArtworkName = title;
      modalImg.src = imgSrc;
      modalImg.alt = title;
      modalTitle.innerText = title;
      modalMeta.innerHTML = `<strong>Medium & Details:</strong><br>${technique.replace(/\n/g, '<br>')}${descHtml}<br><br><span class="section-badge">${metaTag}</span>`;

      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    });
  });

  function closeModal() {
    if (modal) {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }
  }

  if (modalClose) {
    modalClose.addEventListener('click', closeModal);
  }

  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && modal.classList.contains('active')) {
      closeModal();
    }
  });

  // 5. Inquire Direct Button
  document.querySelectorAll('.btn-inquire').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const artworkTitle = btn.getAttribute('data-artwork') || 'Sacred Icon';
      openContactWithArtwork(artworkTitle);
    });
  });

  if (modalInquireBtn) {
    modalInquireBtn.addEventListener('click', () => {
      closeModal();
      openContactWithArtwork(currentArtworkName);
    });
  }

  function openContactWithArtwork(artworkName) {
    const contactSection = document.getElementById('contact');
    const interestSelect = document.getElementById('inquiryInterest');
    const messageField = document.getElementById('inquiryMessage');
    const contactForm = document.getElementById('contactForm');
    const formSuccessMessage = document.getElementById('formSuccessMessage');

    if (formSuccessMessage) formSuccessMessage.style.display = 'none';
    if (contactForm) contactForm.style.display = 'block';

    if (interestSelect) {
      const lower = artworkName.toLowerCase();
      if (lower.includes('bulk order') || lower.includes('book') || lower.includes('journal') || lower.includes('kit') || lower.includes('digital') || lower.includes('bundle') || lower.includes('launch notify')) {
        interestSelect.value = 'Painting Kits.';
      } else {
        interestSelect.value = 'Sacred Icons or Prints';
      }
    }
    if (messageField) {
      const lowerName = artworkName.toLowerCase();
      if (lowerName.includes('bulk order')) {
        messageField.value = `Hello Eliosa Studio,\n\nI would like to request parish, bookstore, or group bulk pricing for: "${artworkName}".\nEstimated quantity:\nDate needed:`;
      } else if (lowerName.includes('launch notify')) {
        messageField.value = `Hello Eliosa Studio,\n\nPlease notify me as soon as "${artworkName}" is released!`;
      } else if (lowerName.includes('digital') || lowerName.includes('bundle')) {
        messageField.value = `Hello Eliosa Studio,\n\nI would like to purchase the instant digital download for: "${artworkName}". Please send me the direct Payhip checkout & download link!`;
      } else {
        messageField.value = `Hello Eliosa Studio,\n\nI am interested in acquiring or learning more about: "${artworkName}". Please let me know availability and pricing options.`;
      }
    }

    if (contactSection) {
      contactSection.scrollIntoView({ behavior: 'smooth' });
    }
  }

  // 5b. Direct Digital Download Buttons (Payhip checkout links w/ graceful inquiry fallback)
  const PAYHIP_URL_RE = /^https:\/\/payhip\.com\/(b|order)\/[A-Za-z0-9_-]+\/?$/i;
  document.querySelectorAll('[data-digital-product]').forEach(btn => {
    const key = btn.getAttribute('data-digital-product');
    const name = btn.getAttribute('data-product-name') || 'Eliosa Studio Digital Bundle';
    const price = btn.getAttribute('data-product-price') || '';
    const liveUrl = (key && typeof DIGITAL_STORE_LINKS[key] === 'string') ? DIGITAL_STORE_LINKS[key].trim() : '';

    if (liveUrl && PAYHIP_URL_RE.test(liveUrl)) {
      btn.setAttribute('href', liveUrl);
      btn.setAttribute('target', '_blank');
      btn.setAttribute('rel', 'noopener noreferrer');
      btn.setAttribute('data-checkout-state', 'live');
    } else {
      btn.setAttribute('href', '#contact');
      btn.setAttribute('data-checkout-state', 'request');
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const label = price ? `${name} (${price})` : name;
        openContactWithArtwork(label);
        showToast('Direct checkout link coming right up — submit your email below for an instant Payhip link!');
      });
    }
  });

  // 6. Contact Form Submission (Google Forms Reliable Integration)
  const contactForm = document.getElementById('contactForm');
  const formSuccessMessage = document.getElementById('formSuccessMessage');
  const sendAnotherBtn = document.getElementById('sendAnotherBtn');
  const submitInquiryBtn = document.getElementById('submitInquiryBtn');
  const formEmailAddress = document.getElementById('formEmailAddress');
  const toast = document.getElementById('toastMsg');

  // Direct Google Form Action Endpoint
  const GOOGLE_FORM_ACTION_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSdUX349ubMWNo6F0NVU2tW2vcQOQlz0YnG0lbxLeItynXwVJg/formResponse';

  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      const name = document.getElementById('inquiryName').value.trim();
      const email = document.getElementById('inquiryEmail').value.trim();
      const interest = document.getElementById('inquiryInterest').value;
      const message = document.getElementById('inquiryMessage').value.trim();

      if (!name || !email || !message) {
        return; // HTML5 native validation handles required fields
      }

      // CRITICAL: Google Form requires 'emailAddress' field when "Collect emails" is enabled
      if (formEmailAddress) {
        formEmailAddress.value = email;
      }

      const originalBtnText = submitInquiryBtn ? submitInquiryBtn.innerText : 'Send Inquiry';
      if (submitInquiryBtn) {
        submitInquiryBtn.disabled = true;
        submitInquiryBtn.innerText = 'Sending Inquiry...';
      }

      // Dual-channel guarantee: also fire background fetch with required emailAddress
      try {
        const formData = new FormData();
        formData.append('emailAddress', email);
        formData.append('entry.1545196568', name);
        formData.append('entry.1322933981', email);
        formData.append('entry.1661348622', interest);
        formData.append('entry.1783411280', message);
        formData.append('fvv', '1');
        formData.append('pageHistory', '0');

        fetch(GOOGLE_FORM_ACTION_URL, {
          method: 'POST',
          mode: 'no-cors',
          body: formData
        }).catch((err) => {
          console.warn('Background fetch notification:', err);
        });
      } catch (err) {
        console.warn('Fetch fallback caught:', err);
      }

      // Native form targets google_form_target_iframe simultaneously
      setTimeout(() => {
        contactForm.style.display = 'none';
        if (formSuccessMessage) {
          formSuccessMessage.style.display = 'block';
        }
        showToast('Your inquiry has been submitted directly to Google Forms!');
        if (submitInquiryBtn) {
          submitInquiryBtn.disabled = false;
          submitInquiryBtn.innerText = originalBtnText;
        }
        contactForm.reset();
      }, 500);
    });
  }

  if (sendAnotherBtn) {
    sendAnotherBtn.addEventListener('click', () => {
      if (formSuccessMessage) formSuccessMessage.style.display = 'none';
      if (contactForm) contactForm.style.display = 'block';
    });
  }

  // 7. Free 10-Page Quiet Sanctuary Sample Pack Capture & Download
  const samplePackForm = document.getElementById('samplePackForm');
  const samplePackSuccess = document.getElementById('samplePackSuccess');
  const sampleSubmitBtn = document.getElementById('sampleSubmitBtn');
  const SAMPLE_PDF_PATH = 'assets/downloads/Eliosa_Studio_Quiet_Sanctuary_Sample_Pack_10p.pdf';

  if (samplePackForm) {
    samplePackForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = document.getElementById('sampleName');
      const emailInput = document.getElementById('sampleEmail');
      const firstName = nameInput ? nameInput.value.trim() : '';
      const email = emailInput ? emailInput.value.trim() : '';

      if (!firstName || !email || !email.includes('@')) {
        if (nameInput && !firstName) nameInput.focus();
        else if (emailInput) emailInput.focus();
        showToast('Please enter your first name and a valid email address.');
        return;
      }

      if (sampleSubmitBtn) {
        sampleSubmitBtn.disabled = true;
        sampleSubmitBtn.innerText = 'Preparing Your PDF...';
      }

      try {
        const formData = new FormData();
        formData.append('emailAddress', email);
        formData.append('entry.1545196568', firstName);
        formData.append('entry.1322933981', email);
        formData.append('entry.1661348622', 'Painting Kits.');
        formData.append('entry.1783411280', '[FREE SAMPLE PACK] Subscriber downloaded The Quiet Sanctuary 10-Page Sample Pack PDF.');
        formData.append('fvv', '1');
        formData.append('pageHistory', '0');

        fetch(GOOGLE_FORM_ACTION_URL, {
          method: 'POST',
          mode: 'no-cors',
          body: formData
        }).catch((err) => {
          console.warn('Sample pack signup notification:', err);
        });
      } catch (err) {
        console.warn('Sample pack signup fallback:', err);
      }

      setTimeout(() => {
        samplePackForm.style.display = 'none';
        if (samplePackSuccess) {
          samplePackSuccess.style.display = 'flex';
        }
        // Trigger direct PDF download
        const dl = document.createElement('a');
        dl.href = SAMPLE_PDF_PATH;
        dl.download = 'Eliosa_Studio_Quiet_Sanctuary_Sample_Pack_10p.pdf';
        document.body.appendChild(dl);
        dl.click();
        dl.remove();
        showToast('Your free 10-page Sample Pack PDF download has started!');
      }, 300);
    });
  }

  // 7b. Free 4-Page Orthodox Creed Calligraphy Fingerprint Pack Capture & Download
  const creedFreebieForm = document.getElementById('creedFreebieForm');
  const creedFreebieSuccess = document.getElementById('creedFreebieSuccess');
  const creedSubmitBtn = document.getElementById('creedSubmitBtn');
  const CREED_PDF_PATH = 'assets/downloads/Eliosa_Studio_Orthodox_Creed_Fingerprint_Calligraphy_Free_Printable.pdf';

  if (creedFreebieForm) {
    creedFreebieForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = document.getElementById('creedName');
      const emailInput = document.getElementById('creedEmail');
      const firstName = nameInput ? nameInput.value.trim() : '';
      const email = emailInput ? emailInput.value.trim() : '';

      if (!firstName || !email || !email.includes('@')) {
        if (nameInput && !firstName) nameInput.focus();
        else if (emailInput) emailInput.focus();
        showToast('Please enter your first name and a valid email address.');
        return;
      }

      if (creedSubmitBtn) {
        creedSubmitBtn.disabled = true;
        creedSubmitBtn.innerText = 'Preparing Your PDF...';
      }

      try {
        const formData = new FormData();
        formData.append('emailAddress', email);
        formData.append('entry.1545196568', firstName);
        formData.append('entry.1322933981', email);
        formData.append('entry.1661348622', 'Painting Kits.');
        formData.append('entry.1783411280', '[FREE CREED PRINTABLE] Subscriber downloaded The Orthodox Creed 4-Page Calligraphy Fingerprint Pack PDF.');
        formData.append('fvv', '1');
        formData.append('pageHistory', '0');

        fetch(GOOGLE_FORM_ACTION_URL, {
          method: 'POST',
          mode: 'no-cors',
          body: formData
        }).catch((err) => {
          console.warn('Creed printable signup notification:', err);
        });
      } catch (err) {
        console.warn('Creed printable signup fallback:', err);
      }

      setTimeout(() => {
        creedFreebieForm.style.display = 'none';
        if (creedFreebieSuccess) {
          creedFreebieSuccess.style.display = 'flex';
        }
        const dl = document.createElement('a');
        dl.href = CREED_PDF_PATH;
        dl.download = 'Eliosa_Studio_Orthodox_Creed_Fingerprint_Calligraphy_Free_Printable.pdf';
        document.body.appendChild(dl);
        dl.click();
        dl.remove();
        showToast('Your free 4-page Orthodox Creed Printable PDF download has started!');
      }, 300);
    });
  }

  // 8. Dynamic Footer Year
  const yearEl = document.getElementById('currentYear');
  if (yearEl) {
    const yr = new Date().getFullYear();
    if (yr >= 2026) yearEl.textContent = String(yr);
  }

  function showToast(text) {
    if (!toast) return;
    toast.innerText = text;
    toast.style.display = 'block';
    setTimeout(() => {
      toast.style.display = 'none';
    }, 4500);
  }
});
