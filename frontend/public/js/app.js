// ═══════════════════════════════════════════════════════
//  Blogify — Frontend App
// ═══════════════════════════════════════════════════════

const API = 'http://localhost:5000/api';

// ─── STATE ────────────────────────────────────────────
let currentUser = null;
let currentPage = 1;
let searchTimeout = null;
let currentPostSlug = null;

// ─── INIT ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');
  if (token && user) {
    currentUser = JSON.parse(user);
    updateNavForUser();
  }
  showPage('home');
});

// ─── NAVIGATION ───────────────────────────────────────
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const page = document.getElementById(`page-${pageId}`);
  if (page) {
    page.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    closeMobileMenu();
  }

  switch (pageId) {
    case 'home': loadHomePosts(); break;
    case 'explore': loadExplorePosts(); break;
    case 'my-posts':
      if (!currentUser) { showPage('login'); return; }
      loadMyPosts();
      break;
    case 'new-post':
      if (!currentUser) { showPage('login'); return; }
      resetEditor();
      break;
  }
}

function toggleMobileMenu() {
  document.getElementById('navLinks').classList.toggle('open');
}
function closeMobileMenu() {
  document.getElementById('navLinks').classList.remove('open');
}

function updateNavForUser() {
  document.getElementById('authLinks').classList.add('hidden');
  document.getElementById('userLinks').classList.remove('hidden');
}

function updateNavForGuest() {
  document.getElementById('authLinks').classList.remove('hidden');
  document.getElementById('userLinks').classList.add('hidden');
}

// ─── API HELPER ───────────────────────────────────────
async function apiCall(endpoint, method = 'GET', body = null) {
  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('token');
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const config = { method, headers };
  if (body) config.body = JSON.stringify(body);

  try {
    const res = await fetch(`${API}${endpoint}`, config);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.errors?.[0]?.msg || 'Request failed');
    return data;
  } catch (err) {
    throw err;
  }
}

// ─── TOAST ────────────────────────────────────────────
function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast show ${type}`;
  setTimeout(() => toast.classList.remove('show'), 3500);
}

// ─── AUTH ─────────────────────────────────────────────
async function login(e) {
  e.preventDefault();
  try {
    const data = await apiCall('/auth/login', 'POST', {
      email: document.getElementById('loginEmail').value,
      password: document.getElementById('loginPassword').value,
    });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    currentUser = data.user;
    updateNavForUser();
    showToast('Welcome back! 👋', 'success');
    showPage('home');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function register(e) {
  e.preventDefault();
  try {
    const data = await apiCall('/auth/register', 'POST', {
      full_name: document.getElementById('regName').value,
      username: document.getElementById('regUsername').value,
      email: document.getElementById('regEmail').value,
      password: document.getElementById('regPassword').value,
    });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    currentUser = data.user;
    updateNavForUser();
    showToast('Account created! Welcome to Blogify ✦', 'success');
    showPage('home');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  currentUser = null;
  updateNavForGuest();
  showToast('Logged out. See you soon!');
  showPage('home');
}

// ─── POSTS — HOME ─────────────────────────────────────
async function loadHomePosts() {
  const container = document.getElementById('homePosts');
  container.innerHTML = '<div class="loading-spinner">Loading stories...</div>';
  try {
    const data = await apiCall('/posts?limit=6');
    container.innerHTML = '';
    if (!data.posts.length) {
      container.innerHTML = emptyState('No stories yet', 'Be the first to write something!');
      return;
    }
    data.posts.forEach(post => container.appendChild(createPostCard(post)));
  } catch {
    container.innerHTML = errorState('Failed to load posts');
  }
}

// ─── POSTS — EXPLORE ──────────────────────────────────
async function loadExplorePosts(page = 1, search = '') {
  const container = document.getElementById('explorePosts');
  container.innerHTML = '<div class="loading-spinner">Loading...</div>';
  try {
    const query = search ? `&search=${encodeURIComponent(search)}` : '';
    const data = await apiCall(`/posts?page=${page}&limit=9${query}`);
    container.innerHTML = '';
    if (!data.posts.length) {
      container.innerHTML = emptyState('No stories found', search ? 'Try a different search term' : 'Check back soon!');
    } else {
      data.posts.forEach(post => container.appendChild(createPostCard(post)));
    }
    renderPagination(data.page, data.totalPages);
  } catch {
    container.innerHTML = errorState('Failed to load posts');
  }
}

function handleSearch(e) {
  if (searchTimeout) clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    loadExplorePosts(1, e.target.value.trim());
  }, 400);
}

function renderPagination(current, total) {
  const el = document.getElementById('pagination');
  el.innerHTML = '';
  if (total <= 1) return;
  for (let i = 1; i <= total; i++) {
    const btn = document.createElement('button');
    btn.textContent = i;
    if (i === current) btn.classList.add('active');
    btn.onclick = () => loadExplorePosts(i, document.getElementById('searchInput')?.value || '');
    el.appendChild(btn);
  }
}

// ─── POST CARD ────────────────────────────────────────
function createPostCard(post) {
  const card = document.createElement('div');
  card.className = 'post-card';
  card.onclick = () => loadPostPage(post.slug);

  const tags = (post.tags || []).slice(0, 3).map(t =>
    `<span class="tag-pill">${escapeHtml(t)}</span>`
  ).join('');

  const initials = (post.full_name || post.username || '?').charAt(0).toUpperCase();
  const date = formatDate(post.created_at);

  card.innerHTML = `
    <div class="post-card-body">
      ${tags ? `<div class="post-card-tags">${tags}</div>` : ''}
      <h3 class="post-card-title">${escapeHtml(post.title)}</h3>
      <p class="post-card-excerpt">${escapeHtml(post.excerpt || '')}</p>
      <div class="post-card-footer">
        <div class="post-author">
          <div class="author-avatar">${initials}</div>
          <div>
            <div class="author-name">${escapeHtml(post.full_name || post.username)}</div>
            <div class="post-date">${date}</div>
          </div>
        </div>
        <div class="post-stats">
          <span class="post-stat">👁 ${post.views || 0}</span>
          <span class="post-stat">💬 ${post.comment_count || 0}</span>
        </div>
      </div>
    </div>
  `;
  return card;
}

// ─── SINGLE POST ──────────────────────────────────────
async function loadPostPage(slug) {
  currentPostSlug = slug;
  showPage('post');

  const postContainer = document.getElementById('postContent');
  const commentsContainer = document.getElementById('commentsSection');
  postContainer.innerHTML = '<div class="loading-spinner">Loading story...</div>';
  commentsContainer.innerHTML = '';

  try {
    const data = await apiCall(`/posts/${slug}`);
    const { post, comments } = data;

    const tags = (post.tags || []).map(t => `<span class="tag-pill">${escapeHtml(t)}</span>`).join('');
    const initials = (post.full_name || post.username || '?').charAt(0).toUpperCase();
    const canEdit = currentUser && (currentUser.id === post.author_id || currentUser.role === 'admin');

    postContainer.innerHTML = `
      <button class="post-back-btn" onclick="showPage('explore')">← Back to stories</button>
      ${tags ? `<div class="post-header-tags">${tags}</div>` : ''}
      <h1 class="post-title">${escapeHtml(post.title)}</h1>
      <div class="post-meta">
        <div class="post-meta-author">
          <div class="author-avatar" style="width:40px;height:40px;font-size:1rem;">${initials}</div>
          <div class="post-author-details">
            <span class="post-author-name">${escapeHtml(post.full_name || post.username)}</span>
            <span class="post-meta-date">${formatDate(post.created_at)}</span>
          </div>
        </div>
        <span class="post-meta-divider">|</span>
        <div class="post-meta-stats">
          <span>👁 ${post.views || 0} views</span>
          <span>💬 ${comments.length} comments</span>
        </div>
      </div>
      <div class="post-body">${renderMarkdown(post.content)}</div>
      ${canEdit ? `
        <div class="post-actions">
          <button class="btn-primary btn-sm" onclick="editPost(${post.id})">Edit Post</button>
          <button class="btn-danger btn-sm" onclick="deletePost(${post.id})">Delete</button>
        </div>
      ` : ''}
    `;

    // render comments
    renderComments(post.id, comments, commentsContainer);
  } catch (err) {
    postContainer.innerHTML = errorState('Post not found or failed to load');
  }
}

function renderComments(postId, comments, container) {
  const loginRequired = !currentUser
    ? `<p style="color:var(--text-3);font-size:0.9rem;">
        <a href="#" onclick="showPage('login')">Sign in</a> to leave a comment.
       </p>`
    : '';

  const commentForm = currentUser ? `
    <div class="comment-form-card">
      <h4>Leave a comment</h4>
      <textarea id="newCommentText" placeholder="Share your thoughts..."></textarea>
      <button class="btn-primary btn-sm" onclick="submitComment(${postId})">Post Comment</button>
    </div>
  ` : `<div class="comment-form-card">${loginRequired}</div>`;

  const commentItems = buildCommentTree(comments);

  container.innerHTML = `
    <h2 class="comments-title">Comments (${comments.length})</h2>
    ${commentForm}
    <div class="comment-list" id="commentList">${commentItems}</div>
  `;
}

function buildCommentTree(comments) {
  const roots = comments.filter(c => !c.parent_id);
  const replies = comments.filter(c => c.parent_id);

  return roots.map(c => {
    const childReplies = replies.filter(r => r.parent_id === c.id);
    return commentHTML(c, false) + childReplies.map(r => commentHTML(r, true)).join('');
  }).join('');
}

function commentHTML(c, isReply) {
  const initials = (c.full_name || c.username || '?').charAt(0).toUpperCase();
  const canEdit = currentUser && currentUser.id === c.author_id;

  const replyBtn = currentUser && !isReply
    ? `<button onclick="toggleReplyForm(${c.id})">↩ Reply</button>`
    : '';
  const editBtn = canEdit ? `<button onclick="deleteComment(${c.id})">Delete</button>` : '';

  return `
    <div class="comment-item ${isReply ? 'is-reply' : ''}" id="comment-${c.id}">
      <div class="comment-header">
        <div class="author-avatar" style="width:28px;height:28px;font-size:0.75rem;flex-shrink:0;">${initials}</div>
        <span class="comment-author">${escapeHtml(c.full_name || c.username)}</span>
        <span class="comment-time">${formatDate(c.created_at)}</span>
      </div>
      <div class="comment-content">${escapeHtml(c.content)}</div>
      <div class="comment-actions">${replyBtn}${editBtn}</div>
      ${!isReply ? `<div class="reply-form hidden" id="reply-form-${c.id}">
        <textarea id="reply-text-${c.id}" placeholder="Write a reply..."></textarea>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary btn-sm" onclick="submitReply(${currentPostSlug ? `'${currentPostSlug}'` : 'null'}, ${c.id})">Post Reply</button>
          <button class="btn-ghost btn-sm" onclick="toggleReplyForm(${c.id})">Cancel</button>
        </div>
      </div>` : ''}
    </div>
  `;
}

function toggleReplyForm(commentId) {
  const form = document.getElementById(`reply-form-${commentId}`);
  form.classList.toggle('hidden');
}

async function submitComment(postId) {
  const text = document.getElementById('newCommentText').value.trim();
  if (!text) return showToast('Please write a comment', 'error');
  try {
    await apiCall(`/posts/${postId}/comments`, 'POST', { content: text });
    showToast('Comment posted! ✦', 'success');
    loadPostPage(currentPostSlug);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function submitReply(slug, parentId) {
  const text = document.getElementById(`reply-text-${parentId}`).value.trim();
  if (!text) return showToast('Please write a reply', 'error');

  // Need to get post id
  try {
    const data = await apiCall(`/posts/${slug}`);
    await apiCall(`/posts/${data.post.id}/comments`, 'POST', { content: text, parent_id: parentId });
    showToast('Reply posted!', 'success');
    loadPostPage(slug);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteComment(commentId) {
  if (!confirm('Delete this comment?')) return;
  try {
    await apiCall(`/posts/comments/${commentId}`, 'DELETE');
    showToast('Comment deleted');
    loadPostPage(currentPostSlug);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ─── MY POSTS ─────────────────────────────────────────
async function loadMyPosts() {
  const container = document.getElementById('myPostsList');
  container.innerHTML = '<div class="loading-spinner">Loading your stories...</div>';
  try {
    const data = await apiCall('/posts/user/my-posts');
    container.innerHTML = '';
    if (!data.posts.length) {
      container.innerHTML = `<div class="empty-state">
        <div class="empty-state-icon">✦</div>
        <h3>No stories yet</h3>
        <p>Start writing your first story!</p>
      </div>`;
      return;
    }
    data.posts.forEach(post => {
      const item = document.createElement('div');
      item.className = 'my-post-item';
      item.innerHTML = `
        <div class="my-post-info">
          <div class="my-post-title">${escapeHtml(post.title)}</div>
          <div class="my-post-meta">
            <span class="status-badge status-${post.status}">${post.status}</span>
            <span>${formatDate(post.created_at)}</span>
            <span>👁 ${post.views || 0}</span>
            <span>💬 ${post.comment_count || 0}</span>
          </div>
        </div>
        <div class="my-post-actions">
          <button class="btn-ghost btn-sm" onclick="viewPost('${post.slug}')">View</button>
          <button class="btn-primary btn-sm" onclick="editPost(${post.id})">Edit</button>
          <button class="btn-danger btn-sm" onclick="deletePost(${post.id})">Delete</button>
        </div>
      `;
      container.appendChild(item);
    });
  } catch {
    container.innerHTML = errorState('Failed to load your posts');
  }
}

// ─── POST EDITOR ──────────────────────────────────────
function resetEditor() {
  document.getElementById('editorTitle').textContent = 'New Story';
  document.getElementById('editPostId').value = '';
  document.getElementById('postTitle').value = '';
  document.getElementById('postExcerpt').value = '';
  document.getElementById('postTags').value = '';
  document.getElementById('postContent').value = '';
  document.getElementById('postStatus').value = 'published';
}

async function editPost(postId) {
  try {
    const data = await apiCall(`/posts/user/my-posts`);
    const post = data.posts.find(p => p.id === postId);
    if (!post) return showToast('Post not found', 'error');

    showPage('new-post');
    document.getElementById('editorTitle').textContent = 'Edit Story';
    document.getElementById('editPostId').value = postId;
    document.getElementById('postTitle').value = post.title;
    document.getElementById('postExcerpt').value = post.excerpt || '';
    document.getElementById('postTags').value = (post.tags || []).join(', ');
    document.getElementById('postContent').value = post.content;
    document.getElementById('postStatus').value = post.status;
  } catch {
    showToast('Failed to load post for editing', 'error');
  }
}

async function submitPost(e) {
  e.preventDefault();
  const editId = document.getElementById('editPostId').value;
  const tagsRaw = document.getElementById('postTags').value;
  const tags = tagsRaw ? tagsRaw.split(',').map(t => t.trim()).filter(Boolean) : [];

  const payload = {
    title: document.getElementById('postTitle').value,
    content: document.getElementById('postContent').value,
    excerpt: document.getElementById('postExcerpt').value,
    tags,
    status: document.getElementById('postStatus').value,
  };

  try {
    if (editId) {
      await apiCall(`/posts/${editId}`, 'PUT', payload);
      showToast('Story updated! ✦', 'success');
    } else {
      await apiCall('/posts', 'POST', payload);
      showToast('Story published! ✦', 'success');
    }
    showPage('my-posts');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deletePost(postId) {
  if (!confirm('Are you sure you want to delete this post?')) return;
  try {
    await apiCall(`/posts/${postId}`, 'DELETE');
    showToast('Post deleted');
    showPage('my-posts');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function viewPost(slug) {
  loadPostPage(slug);
}

// ─── HELPERS ──────────────────────────────────────────
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(str) {
  if (!str) return '';
  return new Date(str).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Simple markdown-like renderer
function renderMarkdown(text) {
  if (!text) return '';
  let html = escapeHtml(text);
  // Headers
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  // Italic
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  // Code
  html = html.replace(/`(.+?)`/g, '<code>$1</code>');
  // Lists
  html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
  html = html.replace(/((<li>.*<\/li>\n?)+)/g, '<ul>$1</ul>');
  // Paragraphs
  html = html.replace(/\n\n/g, '</p><p>');
  return `<p>${html}</p>`;
}

function emptyState(title, sub) {
  return `<div class="empty-state">
    <div class="empty-state-icon">✦</div>
    <h3>${title}</h3>
    <p>${sub}</p>
  </div>`;
}

function errorState(msg) {
  return `<div class="empty-state">
    <div class="empty-state-icon">⚠</div>
    <h3>${msg}</h3>
    <p>Please check your connection and try again.</p>
  </div>`;
}
