// ==========================================
// 1. ตั้งค่าการเชื่อมต่อ Supabase
// ==========================================
const SUPABASE_URL = 'https://YOUR_PROJECT_ID.supabase.co';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let allActivities = [];
let currentUserRole = 'student';

// ==========================================
// 2. จัดการหน้า Login & Register (index.html)
// ==========================================
function switchTab(tab) {
  const loginForm = document.getElementById('login-form');
  const regForm = document.getElementById('register-form');
  const tabLogin = document.getElementById('tab-login');
  const tabReg = document.getElementById('tab-register');
  hideAlert();

  if (tab === 'login') {
    loginForm.classList.remove('hidden');
    regForm.classList.add('hidden');
    tabLogin.classList.add('active');
    tabReg.classList.remove('active');
  } else {
    loginForm.classList.add('hidden');
    regForm.classList.remove('hidden');
    tabLogin.classList.remove('active');
    tabReg.classList.add('active');
  }
}

function showAlert(message, type = 'error') {
  const alertBox = document.getElementById('alert-box');
  if (!alertBox) return;
  alertBox.textContent = message;
  alertBox.className = `alert ${type}`;
}

function hideAlert() {
  const alertBox = document.getElementById('alert-box');
  if (alertBox) alertBox.className = 'alert hidden';
}

// สมัครสมาชิก
const registerForm = document.getElementById('register-form');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const studentCode = document.getElementById('reg-code').value.trim();
    const fullName = document.getElementById('reg-name').value.trim();
    const department = document.getElementById('reg-dept').value;
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;

    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
    });

    if (error) {
      showAlert('สมัครสมาชิกไม่สำเร็จ: ' + error.message, 'error');
      return;
    }

    if (data.user) {
      const { error: profileError } = await supabaseClient.from('users').insert([{
        id: data.user.id,
        student_or_staff_id: studentCode,
        full_name: fullName,
        department: department,
        email: email,
        role: 'student'
      }]);

      if (profileError) {
        showAlert('บันทึกข้อมูลโปรไฟล์ไม่สำเร็จ: ' + profileError.message, 'error');
        return;
      }

      showAlert('สมัครสมาชิกสำเร็จ! กำลังเข้าสู่ระบบ...', 'success');
      setTimeout(() => { window.location.href = 'calendar.html'; }, 1200);
    }
  });
}

// เข้าสู่ระบบ
const loginForm = document.getElementById('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    const { error } = await supabaseClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      showAlert('อีเมลหรือรหัสผ่านไม่ถูกต้อง: ' + error.message, 'error');
      return;
    }

    window.location.href = 'calendar.html';
  });
}

// ==========================================
// 3. จัดการหน้าปฏิทินกิจกรรม (calendar.html)
// ==========================================
async function initCalendarPage() {
  if (!document.getElementById('activity-list')) return;

  // ตรวจสอบสิทธิ์การเข้าสู่ระบบ (Decision Check)
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) {
    window.location.href = 'index.html';
    return;
  }

  // ดึงข้อมูลโปรไฟล์ผู้ใช้
  const { data: profile } = await supabaseClient
    .from('users')
    .select('*')
    .eq('id', session.user.id)
    .single();

  if (profile) {
    document.getElementById('user-name').textContent = `${profile.full_name} (${profile.student_or_staff_id})`;
    document.getElementById('user-dept').textContent = `${profile.department} | สิทธิ์: ${profile.role}`;
    currentUserRole = profile.role;

    if (currentUserRole === 'admin') {
      document.getElementById('btn-open-modal').classList.remove('hidden');
      document.getElementById('admin-col').classList.remove('hidden');
    }
  } else {
    document.getElementById('user-name').textContent = session.user.email;
  }

  await loadActivities();
}

async function loadActivities() {
  const { data, error } = await supabaseClient
    .from('activities')
    .select('*')
    .order('activity_date', { ascending: true });

  if (error) {
    document.getElementById('activity-list').innerHTML =
      `<tr><td colspan="6" class="text-center">เกิดข้อผิดพลาดในการโหลดข้อมูล: ${error.message}</td></tr>`;
    return;
  }

  allActivities = data || [];
  renderActivities(allActivities);
}

function renderActivities(list) {
  const tbody = document.getElementById('activity-list');
  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center">ไม่พบข้อมูลกิจกรรม</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(item => {
    const statusClass =
      item.status === 'เสร็จสิ้น' ? 'status-done' :
      item.status === 'กำลังดำเนินการ' ? 'status-ongoing' : 'status-upcoming';

    const formattedDate = new Date(item.activity_date).toLocaleDateString('th-TH', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

    const adminButtons = currentUserRole === 'admin' ? `
      <td>
        <button class="btn-sm btn-edit" onclick="editActivity(${item.id})">แก้ไข</button>
        <button class="btn-sm btn-delete" onclick="deleteActivity(${item.id})">ลบ</button>
      </td>` : '';

    return `
      <tr>
        <td><strong>${formattedDate}</strong></td>
        <td>${item.activity_name}</td>
        <td>${item.location}</td>
        <td>${item.description || '-'}</td>
        <td><span class="status-badge ${statusClass}">${item.status}</span></td>
        ${adminButtons}
      </tr>
    `;
  }).join('');
}

function filterActivities() {
  const keyword = document.getElementById('search-input').value.toLowerCase();
  const status = document.getElementById('status-filter').value;

  const filtered = allActivities.filter(item => {
    const matchText = item.activity_name.toLowerCase().includes(keyword) ||
                      item.location.toLowerCase().includes(keyword);
    const matchStatus = status === 'all' || item.status === status;
    return matchText && matchStatus;
  });

  renderActivities(filtered);
}

// ==========================================
// 4. จัดการเพิ่ม/แก้ไข/ลบกิจกรรม (สำหรับ Admin)
// ==========================================
function openActivityModal() {
  document.getElementById('modal-title').textContent = 'เพิ่มกิจกรรมใหม่';
  document.getElementById('activity-form').reset();
  document.getElementById('act-id').value = '';
  document.getElementById('activity-modal').classList.remove('hidden');
}

function closeActivityModal() {
  document.getElementById('activity-modal').classList.add('hidden');
}

function editActivity(id) {
  const item = allActivities.find(a => a.id === id);
  if (!item) return;

  document.getElementById('modal-title').textContent = 'แก้ไขข้อมูลกิจกรรม';
  document.getElementById('act-id').value = item.id;
  document.getElementById('act-name').value = item.activity_name;
  document.getElementById('act-date').value = item.activity_date;
  document.getElementById('act-location').value = item.location;
  document.getElementById('act-status').value = item.status;
  document.getElementById('act-desc').value = item.description || '';
  document.getElementById('activity-modal').classList.remove('hidden');
}

const activityForm = document.getElementById('activity-form');
if (activityForm) {
  activityForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('act-id').value;
    const payload = {
      activity_name: document.getElementById('act-name').value.trim(),
      activity_date: document.getElementById('act-date').value,
      location: document.getElementById('act-location').value.trim(),
      status: document.getElementById('act-status').value,
      description: document.getElementById('act-desc').value.trim(),
    };

    if (id) {
      await supabaseClient.from('activities').update(payload).eq('id', id);
    } else {
      await supabaseClient.from('activities').insert([payload]);
    }

    closeActivityModal();
    await loadActivities();
  });
}

async function deleteActivity(id) {
  if (!confirm('ยืนยันการลบกิจกรรมนี้หรือไม่?')) return;
  await supabaseClient.from('activities').delete().eq('id', id);
  await loadActivities();
}

async function logout() {
  await supabaseClient.auth.signOut();
  window.location.href = 'index.html';
}

// เริ่มทำงานเมื่อโหลดหน้า calendar.html
initCalendarPage();
