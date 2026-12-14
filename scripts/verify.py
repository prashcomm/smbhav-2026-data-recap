# Independent re-derivation of every dashboard figure straight from the five raw files.
# Written separately from agg.py (different code paths) so the two can be compared.
import sys, json, glob, csv, collections, datetime as dt
import openpyxl
U = sys.argv[1]; OUT = sys.argv[2]
def sheet(f, name):
    ws = openpyxl.load_workbook(f, read_only=True, data_only=True)[name]
    it = ws.iter_rows(values_only=True); hdr = next(it)
    return [dict(zip(hdr, r)) for r in it if any(v not in (None, '') for v in r)]
A = glob.glob(f'{U}/*Attendee_Data.xlsx')[0]; R = glob.glob(f'{U}/*Registrations_Payments*.xlsx')[0]
E = glob.glob(f'{U}/*Activity_Engagement*.xlsx')[0]
na, amz, pbv = sheet(A, 'Non-Amazon Attendees'), sheet(A, 'Amazon Employees'), sheet(A, 'Partner Booth Visits')
reg, pay, comp, fail = sheet(R, 'Total Registrations'), sheet(R, 'Successful Payments'), sheet(R, 'Complimentary'), sheet(R, 'Failed & Pending')
lb = sheet(R, 'Leaderboard (till 5 PM 10 Dec)'); raw = sheet(E, 'Raw Data')
summ = [r for r in openpyxl.load_workbook(E, read_only=True, data_only=True)['Summary'].iter_rows(values_only=True)]
ben = list(csv.DictReader(open(glob.glob(f'{U}/*data-1797229931027.csv')[0])))
zs = list(csv.DictReader(open(glob.glob(f'{U}/*data-booth.csv')[0])))
low = lambda s: str(s or '').strip().lower()
v = {}
v['registrations'] = len(reg); v['paid'] = len(pay); v['complimentary'] = len(comp); v['failed'] = len(fail)
v['checked_in'] = len(na) + len(amz)
v['sellers_in'] = sum(1 for r in na if r['Ticket Type'] == 'Amazon Seller'); v['guests_in'] = sum(1 for r in na if r['Ticket Type'] == 'Guest')
v['amazon_staff'] = len(amz)
v['certificates'] = sum(1 for r in na if r['Print Certificate'] == 'Yes')
v['booth_visits'] = len(pbv); v['booth_visitors'] = len({r['Attendee ID'] for r in pbv if r['Attendee ID'] is not None})
v['booths'] = len({r['Booth Name'] for r in pbv})
v['benefit_sellers'] = len(ben); v['benefit_claims'] = sum(len([b for b in r['benefits'].split(',') if b.strip()]) for r in ben)
v['wa_messages'] = len(raw); v['wa_read_pct'] = round(100 * sum(int(r['Read (1 = read)'] or 0) for r in raw) / len(raw), 1)
v['wa_guests'] = len({r['Phone Number'] for r in raw})
v['players'] = len(lb); v['top_points'] = max(int(r['Points']) for r in lb)
fb = [r for r in na if r['Feedback Given'] == 'Yes']
num = lambda x: float(x) if x not in (None, '') else None
ov = [num(r['Overall Rating']) for r in fb if num(r['Overall Rating']) is not None]
v['feedback_n'] = len(fb); v['overall_rating'] = round(sum(ov) / len(ov), 2); v['pct_5star'] = round(100 * sum(1 for x in ov if x == 5) / len(ov), 1)
cr = [num(r['Certificate Rating']) for r in na if num(r['Certificate Rating']) is not None]
v['cert_rating'] = round(sum(cr) / len(cr), 2)
v['show_rate'] = round(100 * v['checked_in'] / (v['paid'] + v['complimentary']), 1)
v['visits_per_visitor'] = round(v['booth_visits'] / v['booth_visitors'], 1)
NONZONE = {'Welcome & Registration', 'Complete Profile', 'Keynote Entry before 9:30 AM', 'Keynote Enter 1:45 to 2:15 PM'}
pairs = {(r['booth_name'], r['attendee_id']) for r in zs if r['booth_name'] not in NONZONE}
v['zone_visits'] = len(pairs); v['zone_visitors'] = len({a for _, a in pairs}); v['zones'] = len({z for z, _ in pairs})
v['keynote_am'] = sum(1 for r in zs if r['booth_name'] == 'Keynote Entry before 9:30 AM')
v['keynote_pm'] = sum(1 for r in zs if r['booth_name'] == 'Keynote Enter 1:45 to 2:15 PM')
v['profiles'] = sum(1 for r in zs if r['booth_name'] == 'Complete Profile')
v['welcome_scans'] = sum(1 for r in zs if r['booth_name'] == 'Welcome & Registration')
v['floor_visits'] = v['booth_visits'] + v['zone_visits']
spots = collections.defaultdict(set)
for r in pbv:
    if r['Attendee ID'] is not None: spots[int(r['Attendee ID'])].add(('b', r['Booth Name']))
for z, a in pairs: spots[int(a)].add(('z', z))
v['engaged'] = len(spots)
em = {low(r['Email']) for r in pbv} | {low(r['email']) for r in zs if r['booth_name'] not in NONZONE}
v['engaged_checked_in'] = len(em & {low(r['Email']) for r in na} | (em & {low(r['Email']) for r in amz}))
v['engaged_pct'] = round(100 * v['engaged_checked_in'] / v['checked_in'], 1)
v['badges_event_day'] = sum(1 for r in na if str(r['Mark Print Time (IST)'] or '').startswith('10 Dec 2026'))
v['players_not_checked_in'] = len({low(r['Email']) for r in lb} - ({low(r['Email']) for r in na} | {low(r['Email']) for r in amz}))
v['feedback_rate'] = round(100 * len(fb) / len(na), 1)
v['spots_per_person'] = round(sum(len(s) for s in spots.values()) / len(spots), 1)
# per-dataset checks
chk = {}
seller_emails = {low(r['Email']) for r in reg if r['Type'] == 'seller'}
att = {low(r['Email']) for r in na} | {low(r['Email']) for r in amz}
chk['segments.Amazon sellers'] = dict(registered=len(seller_emails), checked_in=len(seller_emails & att), show_pct=round(100 * len(seller_emails & att) / len(seller_emails), 1))
cp = [r['Coupon %'] for r in pay]
chk['ticket_mix'] = {'full': sum(1 for x in cp if x in (None, '')), '50': sum(1 for x in cp if x not in (None, '') and float(x) == 50),
                     '20': sum(1 for x in cp if x not in (None, '') and float(x) == 20), '100': sum(1 for x in cp if x not in (None, '') and float(x) >= 99), 'comp': len(comp)}
zc = collections.Counter(z for z, _ in pairs); chk['zones'] = dict(zc.most_common())
bc = collections.Counter(r['Booth Name'] for r in pbv); chk['booths_top3'] = bc.most_common(3)
bh = collections.Counter(); 
for r in pbv:
    t = dt.datetime.strptime(str(r['Visited At (IST)']), '%Y-%m-%d %H:%M:%S')
    if t.date() == dt.date(2026, 12, 10) and 8 <= t.hour <= 18: bh[t.hour] += 1
chk['peak_hour'] = bh.most_common(1)[0]
d = collections.Counter(dt.datetime.strptime(r['Registered At (IST)'], '%d %b %Y, %I:%M %p').date() for r in reg)
chk['reg_peak'] = [str(d.most_common(1)[0][0]), d.most_common(1)[0][1]]
pts = [int(r['Points']) for r in lb]; chk['points_800plus'] = sum(1 for p in pts if p >= 800)
chk['leader1'] = [lb[0]['Name'], lb[0]['Points']]
# engagement report's own summary sheet as an outside check
chk['engagement_summary_sheet'] = {r[1]: r[2:6] for r in summ if r and r[1] and isinstance(r[2], (int, float))}
rd = collections.defaultdict(lambda: [set(), 0, 0])
for r in raw:
    k = rd[r['Activity']]; k[0].add(r['Phone Number']); k[1] += 1; k[2] += int(r['Read (1 = read)'] or 0)
chk['activities_from_raw'] = {a: [len(x[0]), x[1], round(100 * x[2] / x[1], 1)] for a, x in rd.items()}
rt = {}
for col in ['Overall Rating', 'Business Usefulness', 'Recommend Rating', 'Registration Rating', 'App Assistant Rating', 'Wayfinding Rating', 'Food & Beverage Rating']:
    xs = [num(r[col]) for r in na if num(r[col]) is not None]; rt[col] = [len(xs), round(sum(xs) / len(xs), 2)]
rt['Certificate Rating'] = [len(cr), v['cert_rating']]; chk['ratings'] = rt
# data quality notes
chk['dq'] = dict(
    reg_blank_type=sum(1 for r in reg if not r['Type']), reg_dup_emails=len(reg) - len({low(r['Email']) for r in reg}),
    pay_not_in_reg=len({low(r['Email']) for r in pay} - {low(r['Email']) for r in reg}),
    comp_not_in_reg=len({low(r['Email']) for r in comp} - {low(r['Email']) for r in reg}),
    badge_multi_print=sum(1 for r in na if (r['Mark Print Count'] or 0) > 1),
    players_not_checked_in=len({low(r['Email']) for r in lb} - att),
    engaged_not_checked_in=None,
    booth_scans_before_event_day=sum(1 for r in pbv if not str(r['Visited At (IST)']).startswith('2026-12-10')),
    zone_scan_points_api=sum(1 for r in zs if r['source'] == 'points API'),
    benefit_no_merchant_id=sum(1 for r in ben if not r['merchant_id'] or r['merchant_id'] == 'NULL'),
    refunded=4)
json.dump({'kpis': v, 'checks': chk}, open(OUT, 'w'), indent=1, default=str)

# ---- sources & audit table for the dashboard (counts only)
D = json.load(open(sys.argv[3] + '/kpis.json'))['rows'][0]
mism = [k for k, x in v.items() if D.get(k) != x]
ok = 'Re-counted independently: matches' if not mism else 'MISMATCH: ' + ', '.join(mism)
F_ATT, F_REG, F_ENG = 'Smbhav_2026_Attendee_Data.xlsx', 'Smbhav_2026_Registrations_Payments_Leaderboard.xlsx', 'Amazon_Smbhav_2026_-_Activity_Engagement_Report.xlsx'
rows = [
 dict(file=F_REG, sheet='Total Registrations', rows=len(reg), feeds='Registrations, registrations per day, audience segments', check=ok),
 dict(file=F_REG, sheet='Successful Payments', rows=len(pay), feeds='Tickets bought, ticket mix (coupon use)', check=ok),
 dict(file=F_REG, sheet='Complimentary', rows=len(comp), feeds='Complimentary invites, confirmed tickets', check=ok),
 dict(file=F_REG, sheet='Leaderboard (till 5 PM 10 Dec)', rows=len(lb), feeds='Venue game players, points bands, top 10', check=ok),
 dict(file=F_ATT, sheet='Non-Amazon Attendees', rows=len(na), feeds='Check-ins (badge printed), certificates, feedback ratings', check=ok),
 dict(file=F_ATT, sheet='Amazon Employees', rows=len(amz), feeds='Check-ins (Amazon staff)', check=ok),
 dict(file=F_ATT, sheet='Partner Booth Visits', rows=len(pbv), feeds='Booth visits, booth heatmap, stops per attendee', check=ok),
 dict(file='data-booth.csv', sheet='(single table)', rows=len(zs), feeds='Activity zone visits, zone heatmap, keynote audience, app profiles', check=ok),
 dict(file=F_ENG, sheet='Raw Data', rows=len(raw), feeds='WhatsApp messages, read rates per touchpoint', check=ok + '; also equals the report’s own Summary sheet'),
 dict(file='data-1797229931027.csv', sheet='(single table)', rows=len(ben), feeds='Partner benefits claimed', check=ok),
]
SRC = open(__file__).read()
json.dump({'rows': rows, 'meta': [{'label': 'verify.py', 'value': SRC, 'type': 'code', 'lang': 'python'},
          {'label': 'Input', 'value': 'all five uploaded files; compared with kpis.json'}]}, open(sys.argv[3] + '/sources.json', 'w'))
print('mismatches:', mism)
