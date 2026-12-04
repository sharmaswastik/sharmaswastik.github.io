'use strict';

const select = (selector, scope = document) => scope.querySelector(selector);
const selectAll = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, character => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]
));
const plainText = (html = '') => {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content.textContent;
};

const views = selectAll('.view');
const navLinks = selectAll('.nav-link');
const searchDialog = select('#search-dialog');
const searchInput = select('#search-input');
const searchResults = select('#search-results');
const detailDialog = select('#detail-dialog');
const detailBody = select('#detail-body');
const menu = select('.menu-toggle');
const sidebar = select('#sidebar');
const navBackdrop = select('.nav-backdrop');
const desktopLayout = matchMedia('(min-width: 831px)');
const themeButton = select('#theme-toggle');
const themePreference = matchMedia('(prefers-color-scheme: dark)');
const toast = select('#toast');

const sectionNames = Object.fromEntries(navLinks.map(link => [link.hash.slice(1), link.textContent.trim().replace(/^\S+\s+/, '')]));
const searchItems = views.map(view => ({ id: view.id, title: sectionNames[view.id], category: 'Section' }));
const publicationTypes = { journals: 'Journal article', conferences: 'Conference paper', preprints: 'Preprint' };
const publications = Object.entries(publicationTypes).flatMap(([type, label]) =>
  siteData.publications[type].map((paper, index) => ({
    ...paper, id: `paper-${type}-${index + 1}`, type, label
  }))
);

const focusStyles = {
  network: { icon: 'ϟ', color: 'lime' },
  user: { icon: '◎', color: 'lavender' },
  'ev-charger': { icon: '◇', color: 'aqua' },
  'receipt-text': { icon: '▤', color: 'peach' }
};

function registerSearch(id, title, category, keywords = '') {
  searchItems.push({ id, title, category, keywords });
}

function resourceLink(label, url) {
  return url ? `<a class="text-link" href="${escapeHtml(url)}">${escapeHtml(label)}</a>` : '';
}

function renderFocus() {
  const cards = siteData.focusAreas.map((area, index) => {
    const id = `focus-${index + 1}`;
    const { icon, color } = focusStyles[area.icon] || focusStyles.network;
    const mark = `<span class="nav-icon ${color}" aria-hidden="true">${icon}</span>`;
    const title = escapeHtml(area.title);
    const description = `<p>${escapeHtml(area.description)}</p>`;
    registerSearch(id, area.title, 'Research focus', area.description);
    return {
      overview: `<a class="focus-card" href="#${id}">${mark}<strong>${title}</strong>${description}</a>`,
      research: `<article class="focus-card item" id="${id}">${mark}<h3>${title}</h3>${description}</article>`
    };
  });
  select('#home-focus').innerHTML = cards.map(card => card.overview).join('');
  select('#research-focus').innerHTML = cards.map(card => card.research).join('');
}

function renderProjects() {
  select('#project-list').innerHTML = siteData.projects.map((project, index) => {
    const id = `project-${index + 1}`;
    registerSearch(id, project.title, 'Project', `${project.tech} ${plainText(project.description)}`);
    return `<article class="item" id="${id}">
      <div class="eyebrow">${escapeHtml(project.tech)}</div>
      <h3>${escapeHtml(project.title)}</h3>
      <p class="prose">${project.description}</p>
      <div class="actions">
        ${resourceLink('Source code', project.github)}
        ${resourceLink('Paper', project.docs)}
        <button class="filter" type="button" data-explain="${index}">Explain simply</button>
      </div>
      <p class="ai-output" hidden role="status"></p>
    </article>`;
  }).join('');
}

function renderPublications() {
  const featured = publications.find(paper => paper.type === 'journals') || publications[0];
  if (featured) {
    select('#featured-publication').innerHTML = `<article class="featured-card">
      <span class="eyebrow">${featured.label} · ${escapeHtml(featured.year)}</span>
      <h3>${escapeHtml(featured.title)}</h3>
      <p>${escapeHtml(featured.venue)}</p>
      <div class="actions">${resourceLink('Read paper', featured.link)}<a class="text-link" href="#${featured.id}">Citation and links</a></div>
    </article>`;
  }
  const filters = { all: 'All', journals: 'Journals', conferences: 'Conferences' };
  if (siteData.publications.preprints.length) filters.preprints = 'Preprints';
  select('#publication-filters').innerHTML = Object.entries(filters).map(([key, label]) =>
    `<button class="filter" type="button" data-filter="${key}" aria-pressed="${key === 'all'}">${label}</button>`
  ).join('');
  select('#publication-list').innerHTML = publications.map((paper, index) => {
    registerSearch(paper.id, paper.title, 'Publication', `${paper.authors} ${paper.venue} ${paper.year} ${paper.doi}`);
    return `<article class="item" id="${paper.id}" data-publication-type="${paper.type}">
      <div class="eyebrow">${paper.label} · ${escapeHtml(paper.year)}</div>
      <h3>${escapeHtml(paper.title)}</h3>
      <p>${escapeHtml(paper.authors)}</p>
      <p><em>${escapeHtml(paper.venue)}</em></p>
      ${paper.doi ? `<p>${escapeHtml(paper.doi)}</p>` : ''}
      <div class="actions">
        ${resourceLink('Paper', paper.link)}
        ${resourceLink('Preprint', paper.preprint)}
        ${resourceLink('Code', paper.code)}
        ${paper.citation ? `<button class="filter" type="button" data-cite="${index}">Copy citation</button>` : ''}
      </div>
    </article>`;
  }).join('');
}

function setPublicationFilter(type) {
  selectAll('[data-filter]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === type)));
  selectAll('[data-publication-type]').forEach(item => {
    item.hidden = type !== 'all' && type !== item.dataset.publicationType;
  });
}

function renderTeaching() {
  const groups = { pmrf: 'PMRF teaching', institute: 'IIT Kanpur teaching' };
  select('#teaching-list').innerHTML = Object.entries(groups).map(([key, label]) => `
    <section class="gallery-group">
      <h2>${label}</h2>
      <div class="item-list">
        ${siteData.teaching[key].map((course, index) => {
          const id = `course-${key}-${index + 1}`;
          registerSearch(id, course.title, 'Teaching', `${course.role} ${course.period} ${course.description}`);
          return `<article class="item" id="${id}">
            <div class="eyebrow">${escapeHtml(course.period)} · ${escapeHtml(course.role)}</div>
            <h3>${escapeHtml(course.title)}</h3><p>${escapeHtml(course.description)}</p>
            ${course.tags?.length ? `<p class="course-tags">${escapeHtml(course.tags.join(' · '))}</p>` : ''}
            ${course.lectureLink ? `<div class="actions">${resourceLink('Course playlist', course.lectureLink)}</div>` : ''}
          </article>`;
        }).join('')}
      </div>
    </section>`).join('');
}

function renderReading() {
  const groups = { fictional: 'General reading', technical: 'Technical reading', papers: 'Research papers' };
  select('#reading-list').innerHTML = Object.entries(groups).map(([key, label]) => `
    <section class="gallery-group">
      <h2>${label}</h2>
      <div class="item-list${key === 'papers' ? '' : ' book-list'}">
        ${siteData.reads[key].map((book, index) => {
          const id = `reading-${key}-${index + 1}`;
          const link = book.link || (book.searchQuery && `https://www.google.com/search?q=${encodeURIComponent(book.searchQuery)}`);
          const cover = book.cover ? `<img class="book-cover" src="${escapeHtml(book.cover)}" width="240" height="360" loading="lazy" decoding="async" alt="">` : '';
          registerSearch(id, book.title, 'Reading list', `${book.author} ${book.description}`);
          return `<article class="item${cover ? ' book-card' : ''}" id="${id}">
            ${cover}
            <div>
              <div class="eyebrow">${escapeHtml(book.author)}</div>
              <h3>${escapeHtml(book.title)}</h3><p>${escapeHtml(book.description)}</p>
              ${link ? `<div class="actions">${resourceLink(book.link ? 'Read paper' : 'Find this title', link)}</div>` : ''}
            </div>
          </article>`;
        }).join('')}
      </div>
    </section>`).join('');
}

function renderWriting() {
  select('#writing-list').innerHTML = blogPosts.map(post => {
    const id = `post-${post.id}`;
    registerSearch(id, post.title, 'Writing', `${post.summary} ${plainText(post.content)}`);
    return `<article class="item" id="${id}">
      <div class="eyebrow">${escapeHtml(post.date)}</div>
      <h3>${escapeHtml(post.title)}</h3><p>${escapeHtml(post.summary)}</p>
      <div class="actions"><button class="button secondary" type="button" data-post="${post.id}">Read article</button></div>
    </article>`;
  }).join('');
}

function galleryImage(path) {
  const filename = path.split('/').pop().replace(/\.[^.]+$/, '').toLowerCase().replaceAll(' ', '-');
  return `assets/gallery/${encodeURIComponent(filename)}.webp`;
}

function renderGallery() {
  select('#gallery-list').innerHTML = siteData.gallery.map((group, groupIndex) => {
    const id = `gallery-${groupIndex + 1}`;
    registerSearch(id, group.title, 'Gallery');
    return `<section class="gallery-group" id="${id}">
      <h2>${escapeHtml(group.title)}</h2>
      <div class="photo-grid">
        ${group.images.map((path, index) => `
          <button type="button" data-gallery="${groupIndex}" data-photo="${index}" aria-label="Open photo ${index + 1} from ${escapeHtml(group.title)}">
            <img src="${galleryImage(path)}" alt="" loading="lazy" decoding="async">
          </button>`).join('')}
      </div>
    </section>`;
  }).join('');
}

function setNavigation(open) {
  sidebar.classList.toggle('is-open', open);
  menu.setAttribute('aria-expanded', String(open));
  navBackdrop.hidden = !open;
  select('#main').inert = open;
  if (open) select('.sidebar-search').focus();
}

function changeView({ focus = false } = {}) {
  const fragment = location.hash.slice(1);
  if (fragment === 'main') {
    select('#main').focus();
    return;
  }
  const target = document.getElementById(fragment);
  const view = target?.closest('.view') || select('#home');
  views.forEach(section => { section.hidden = section !== view; });
  navLinks.forEach(link => {
    if (link.hash === `#${view.id}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  select('#breadcrumb').textContent = sectionNames[view.id];
  if (view.id === 'cv' && matchMedia('(min-width: 621px)').matches) {
    const preview = select('.cv-preview');
    // Load a fresh copy when opening the viewer after the CV is replaced at the same path.
    const url = new URL(preview.dataset.src, document.baseURI);
    url.searchParams.set('v', String(Date.now()));
    preview.data = url.href;
  }
  if (target?.dataset.publicationType && target.hidden) setPublicationFilter('all');
  const anchor = target && target !== view && view.contains(target) ? target : null;
  if (anchor) {
    anchor.scrollIntoView({ block: 'start' });
  } else {
    window.scrollTo({ top: 0, left: 0 });
  }
  if (focus) {
    const heading = select('h1, h2, h3', anchor || view);
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}

function search(query) {
  const words = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return searchItems.slice(0, views.length);
  const matches = searchItems.map(item => {
    const title = item.title.toLocaleLowerCase();
    const body = `${title} ${item.category} ${item.keywords || ''}`.toLocaleLowerCase();
    const score = words.every(word => body.includes(word)) ? 1 + words.filter(word => title.includes(word)).length : 0;
    return { item, score };
  });
  return matches.filter(match => match.score).sort((left, right) => right.score - left.score).slice(0, 14).map(match => match.item);
}

function renderSearch() {
  const results = search(searchInput.value);
  searchResults.innerHTML = results.map(item => `
    <li><a href="#${item.id}"><span>${escapeHtml(item.title)}</span><small>${item.category}</small></a></li>`
  ).join('') || '<li class="empty" role="status">No matching pages or entries.</li>';
}

function openSearch() {
  if (searchDialog.open || detailDialog.open) return;
  const wasInMenu = sidebar.classList.contains('is-open');
  setNavigation(false);
  if (wasInMenu) menu.focus();
  searchInput.value = '';
  renderSearch();
  searchDialog.showModal();
  searchInput.focus();
}

function handleSearchKeys(event) {
  const options = selectAll('a', searchResults);
  if (!options.length) return;
  if (event.key === 'Enter' && event.target === searchInput) {
    event.preventDefault();
    options[0].click();
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  const current = options.indexOf(document.activeElement);
  const next = event.key === 'ArrowDown' ? current + 1 : (current < 0 ? options.length - 1 : current - 1);
  (options[next] || searchInput).focus();
}

function showDetail(title, html) {
  select('#detail-title').textContent = title;
  detailBody.innerHTML = html;
  detailDialog.showModal();
  detailDialog.scrollTop = 0;
}

let toastTimer;
function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
}

async function copyCitation(paper) {
  try {
    await navigator.clipboard.writeText(paper.citation);
    showToast('Citation copied');
  } catch {
    showDetail('Citation', `<p>${escapeHtml(paper.citation)}</p>`);
  }
}

function setTheme(theme, remember = false) {
  const dark = theme === 'dark';
  document.documentElement.dataset.theme = theme;
  themeButton.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  if (remember) {
    savedTheme = theme;
    try { localStorage.setItem('portfolio-theme', theme); } catch { /* Search previews may restrict storage. */ }
  }
}

let savedTheme;
function initTheme() {
  try { savedTheme = localStorage.getItem('portfolio-theme'); } catch { /* Keep the theme for this page. */ }
  setTheme(savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : (themePreference.matches ? 'dark' : 'light'));
  themePreference.addEventListener('change', event => {
    if (!savedTheme) setTheme(event.matches ? 'dark' : 'light');
  });
  themeButton.addEventListener('click', () => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true);
  });
}

async function requestDraft(prompt) {
  const response = await fetch('https://sharmaswastik.netlify.app/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
    signal: AbortSignal.timeout(20000)
  });
  const data = await response.json();
  if (!response.ok || typeof data.text !== 'string' || !data.text.trim()) {
    throw new Error('Draft unavailable');
  }
  return data.text;
}

async function explainProject(button) {
  const project = siteData.projects[Number(button.dataset.explain)];
  const output = select('.ai-output', button.closest('.item'));
  button.disabled = true;
  output.hidden = false;
  output.textContent = 'Preparing an explanation…';
  try {
    output.textContent = await requestDraft(`Explain this research project in two sentences for a high school student. ${plainText(project.description)}`);
  } catch {
    output.textContent = 'The explanation service is unavailable. The project description and links are above.';
  } finally {
    button.disabled = false;
  }
}

async function draftMessage(button) {
  const topic = select('#draft-topic');
  const message = select('#message-box');
  const status = select('#draft-status');
  if (!topic.value.trim()) {
    status.textContent = 'Enter a topic for your draft.';
    topic.focus();
    return;
  }
  const initialMessage = message.value;
  button.disabled = true;
  status.textContent = 'Preparing a draft…';
  try {
    const draft = await requestDraft(`Draft the body of a professional email under 100 words to Swastik Sharma, a Ph.D. candidate at IIT Kanpur, from a fellow researcher on this topic: ${topic.value.trim()}`);
    if (message.value === initialMessage) {
      message.value = draft;
      status.textContent = 'Draft ready. Review it before sending.';
    } else {
      status.textContent = 'Your message was edited while the draft was being prepared.';
    }
  } catch {
    status.textContent = 'The drafting service is unavailable. You can write your message below.';
  } finally {
    button.disabled = false;
  }
}

select('#biography-copy').innerHTML = siteData.bio;
renderFocus();
renderProjects();
renderPublications();
renderTeaching();
renderReading();
renderWriting();
renderGallery();
initTheme();
changeView();
window.addEventListener('hashchange', () => changeView({ focus: true }));

menu.addEventListener('click', () => setNavigation(!sidebar.classList.contains('is-open')));
navBackdrop.addEventListener('click', () => {
  setNavigation(false);
  menu.focus();
});
desktopLayout.addEventListener('change', () => setNavigation(false));
searchInput.addEventListener('input', renderSearch);
searchDialog.addEventListener('keydown', handleSearchKeys);
searchResults.addEventListener('click', event => {
  if (event.target.closest('a')) searchDialog.close();
});
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openSearch();
  }
  if (event.key === 'Escape' && sidebar.classList.contains('is-open')) {
    setNavigation(false);
    menu.focus();
  }
});
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  const link = event.target.closest('a[href^="#"]');
  if (link && link.hash !== '#main') {
    setNavigation(false);
    if (link.hash === location.hash) changeView({ focus: true });
  }
  if (!button) return;
  if (button.matches('[data-open-search]')) openSearch();
  if (button.matches('[data-close-dialog]')) button.closest('dialog').close();
  if (button.dataset.filter) setPublicationFilter(button.dataset.filter);
  if (button.dataset.cite !== undefined) copyCitation(publications[Number(button.dataset.cite)]);
  if (button.dataset.explain !== undefined) explainProject(button);
  if (button.matches('[data-draft]')) draftMessage(button);
  if (button.dataset.post) {
    const post = blogPosts.find(entry => String(entry.id) === button.dataset.post);
    showDetail(post.title, `<div class="eyebrow">${escapeHtml(post.date)}</div><article class="prose">${post.content}</article>`);
  }
  if (button.dataset.gallery !== undefined) {
    const group = siteData.gallery[Number(button.dataset.gallery)];
    const index = Number(button.dataset.photo);
    showDetail(group.title, `<img class="detail-image" src="${galleryImage(group.images[index])}" alt="Photo ${index + 1} from ${escapeHtml(group.title)}">`);
  }
});
