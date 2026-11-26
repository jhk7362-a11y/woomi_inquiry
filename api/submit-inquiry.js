const { SUPABASE_URL, EMAIL_MAP, EMAIL_RE, mailConfigured, sendMail } = require('./_mail');

const TEXT_FIELDS = ['name', 'empno', 'site', 'dept', 'contact_type', 'contact_value', 'inquiry_type', 'subject', 'content'];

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

  const b = req.body || {};
  const v = {};
  for (const f of TEXT_FIELDS) {
    if (b[f] != null && typeof b[f] !== 'string') {
      res.status(400).json({ error: '입력값이 올바르지 않습니다.' });
      return;
    }
    v[f] = (b[f] || '').trim();
  }
  const assignees = b.assignees;
  const validAssignees = Array.isArray(assignees) && assignees.length > 0
    && assignees.every(p => typeof p === 'string' && Object.prototype.hasOwnProperty.call(EMAIL_MAP, p));
  const validContact = (v.contact_type === 'email' && EMAIL_RE.test(v.contact_value))
    || (v.contact_type === 'phone' && v.contact_value);
  if (!v.name || !v.empno || !v.inquiry_type || !v.subject || !v.content || !validContact || !validAssignees) {
    res.status(400).json({ error: '입력값이 올바르지 않습니다.' });
    return;
  }

  // 1) Supabase 저장
  const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/inquiries`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify([{
      name:          v.name,
      empno:         v.empno,
      site:          v.site || null,
      dept:          v.dept || null,
      contact_type:  v.contact_type,
      contact_value: v.contact_value,
      inquiry_type:  v.inquiry_type,
      assignees:     assignees,
      subject:       v.subject,
      content:       v.content,
    }]),
  });
  if (!insertRes.ok) {
    console.error('문의 저장 오류:', insertRes.status, await insertRes.text());
    res.status(500).json({ error: '문의 저장에 실패했습니다.' });
    return;
  }

  // 2) 담당자 알림 + 문의자 접수 확인 메일
  const affiliation = [v.site, v.dept].filter(Boolean).join(' / ');
  const contact = (v.contact_type === 'email' ? '이메일' : '휴대폰') + ' : ' + v.contact_value;
  const assigneeNames = assignees.join(', ');

  const sends = assignees.map(p => sendMail(EMAIL_MAP[p], {
    name:           v.name,
    employee_id:    v.empno,
    department:     affiliation,
    reply_email:    contact,
    inquiry_type:   v.inquiry_type,
    subject:        v.subject,
    message:        v.content,
    header_message: '새로운 문의가 접수되었습니다',
  }));

  if (v.contact_type === 'email') {
    sends.push(sendMail(v.contact_value, {
      name:           v.name,
      employee_id:    v.empno,
      department:     affiliation,
      reply_email:    contact,
      inquiry_type:   '',
      subject:        v.subject,
      message:        '문의 접수가 완료되었습니다.',
      header_message: `문의가 담당자인 ${assigneeNames}에게 전달이 완료되었습니다.`,
    }));
  }

  try {
    await Promise.all(sends);
  } catch (err) {
    console.error('메일 발송 오류:', err);
    res.status(502).json({ error: '메일 발송에 실패했습니다.' });
    return;
  }

  res.status(200).json({ ok: true });
};
