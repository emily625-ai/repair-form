-- 還原 2026-12-15 公司名稱統一（宗悌選「照建議統一」）
update public.cases set company='台通元順' where id in ('20260624-003','20260731-003','20260731-002');
update public.cases set company='茂雄金屬' where id in ('20260624-007','20260624-007-01');
update public.cases set company='好食在/欣豐' where id='20261027-005';
update public.cases set company='力強' where id='20261012-004';
update public.line_sender_company set company='台通元順' where sender_id='U7dbad49b3aee5690827d2a0e2d44308c';
update public.line_sender_company set company='茂雄金屬' where sender_id='Uab27f9602f3c7a70e282e26231a7d6b0';
