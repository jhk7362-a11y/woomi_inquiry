const { SUPABASE_URL, EMAIL_RE, mailConfigured, sendMail } = require('./_mail');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey || !mailConfigured()) {
    res.status(500).json({ error: '서버 설정 오류입니다.' });
    return;
  }

  const callerToken = (req.headers['authorization'] || '').replace(/^Bearer\s+/i, '');
  if (!callerToken) {
    res.status(401).json({ error: '로그인이 필요합니다.' });
    return;
  }

  const { id } = req.body || {};
  if (id == null || (typeof id !== 'string' && typeof id !== 'number')) {
    res.status(400).json({ error: '문의 번호가 올바르지 않습니다.' });
    return;
  }

  const svcHeaders = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };

  // 1) 호출자 신원 확인
  const callerRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${callerToken}` },
  });
  if (!callerRes.ok) {
    res.status(401).json({ error: '로그인 정보가 유효하지 않습니다.' });
    return;
  }
  const caller = await callerRes.json();

  // 2) 호출자가 관리자인지 확인
  const roleRes = await fetch(
    `${SUPABASE_URL}/rest/v1/admins?user_id=eq.${encodeURIComponent(caller.id)}&select=role`,
    { headers: svcHeaders }
  );
  const roleRows = await roleRes.json();
  if (!roleRes.ok || !roleRows[0]) {
    res.status(403).json({ error: '권한이 없습니다.' });
    return;
  }

  // 3) 문의 조회 (받는 사람은 DB에 저장된 주소로만)
  const rowRes = await fetch(
    `${SUPABASE_URL}/rest/v1/inquiries?id=eq.${encodeURIComponent(id)}&select=*`,
    { headers: svcHeaders }
  );
  const rows = await rowRes.json();
  const row = rowRes.ok && rows[0];
  if (!row || row.status !== 'completed') {
    res.status(404).json({ error: '완료 처리된 문의를 찾을 수 없습니다.' });
    return;
  }

  if (row.contact_type !== 'email' || !EMAIL_RE.test(row.contact_value || '')) {
    res.status(200).json({ ok: true, sent: false });
    return;
  }

  try {
    await sendMail(row.contact_value, {
      name:           row.name,
      employee_id:    row.empno,
      department:     [row.site, row.dept].filter(Boolean).join(' / '),
      reply_email:    '이메일 : ' + row.contact_value,
      inquiry_type:   '',
      subject:        row.subject,
      message:        '문의하신 내용의 처리가 완료되었습니다.\n추가 문의사항이 있으시면 다시 남겨주세요.',
      header_message: '문의하신 내용의 처리가 완료되었습니다.',
    });
  } catch (err) {
    console.error('완료 메일 발송 오류:', err);
    res.status(502).json({ error: '메일 발송에 실패했습니다.' });
    return;
  }

  res.status(200).json({ ok: true, sent: true });
};
