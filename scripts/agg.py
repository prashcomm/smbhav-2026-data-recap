# Builds aggregate-only datasets (no emails/phones) for the Smbhav 2026 dashboard.
import sys, json, os, re
import pandas as pd
U, OUT = sys.argv[1], sys.argv[2]
SRC = open(__file__).read()
A = f"{U}/c25da155-Smbhav_2026_Attendee_Data.xlsx"
R = f"{U}/edb60c78-Smbhav_2026_Registrations_Payments_Leaderboard.xlsx"
E = f"{U}/67f14713-Amazon_Smbhav_2026_-_Activity_Engagement_Report.xlsx"
C = f"{U}/9935c399-data-1797229931027.csv"
Z = f"{U}/248eadba-data-booth.csv"
att = pd.read_excel(A, sheet_name=None); reg = pd.read_excel(R, sheet_name=None)
na, amz, bv = att['Non-Amazon Attendees'], att['Amazon Employees'], att['Partner Booth Visits']
tr, pay, comp, fail = reg['Total Registrations'], reg['Successful Payments'], reg['Complimentary'], reg['Failed & Pending']
lb = reg['Leaderboard (till 5 PM 10 Dec)']
eng = pd.read_excel(E, sheet_name='Raw Data'); ben = pd.read_csv(C)
zs = pd.read_csv(Z); zs['t'] = pd.to_datetime(zs.awarded_at_ist, format='%d %b %Y, %I:%M:%S %p')
NONZONE = {'Welcome & Registration', 'Complete Profile', 'Keynote Entry before 9:30 AM', 'Keynote Enter 1:45 to 2:15 PM'}
za = zs[~zs.booth_name.isin(NONZONE)]
zpairs = za.drop_duplicates(['booth_name', 'attendee_id'])
low = lambda s: s.astype(str).str.strip().str.lower()

def save(name, rows, inputs):
    meta = [{"label": "agg.py", "value": SRC, "type": "code", "lang": "python"},
            {"label": "Input", "value": ", ".join(inputs)}]
    json.dump({"rows": rows, "meta": meta}, open(f"{OUT}/{name}.json", "w"), default=str)

ZON = "data-booth.csv"
ATT, REG, ENG, CSV = "Smbhav_2026_Attendee_Data.xlsx", "Smbhav_2026_Registrations_Payments_Leaderboard.xlsx", "Amazon_Smbhav_2026_-_Activity_Engagement_Report.xlsx", "data-1797229931027.csv"

# --- headline + funnel
fb = na[na['Feedback Given'] == 'Yes']
bv10 = bv.copy(); bv10['t'] = pd.to_datetime(bv10['Visited At (IST)'])
attended_emails = set(low(na.Email)) | set(low(amz.Email))
kpi = dict(registrations=len(tr), paid=len(pay), complimentary=len(comp), failed=len(fail),
           checked_in=len(na) + len(amz), sellers_in=int((na['Ticket Type'] == 'Amazon Seller').sum()),
           guests_in=int((na['Ticket Type'] == 'Guest').sum()), amazon_staff=len(amz),
           certificates=int((na['Print Certificate'] == 'Yes').sum()), booth_visits=len(bv),
           booth_visitors=int(bv['Attendee ID'].nunique()), booths=int(bv['Booth Name'].nunique()),
           benefit_sellers=len(ben), benefit_claims=int(ben.benefits.str.split(',').str.len().sum()),
           wa_messages=len(eng), wa_read_pct=round(eng['Read (1 = read)'].mean() * 100, 1),
           wa_guests=int(eng['Phone Number'].nunique()), players=len(lb), top_points=int(lb.Points.max()),
           feedback_n=len(fb), overall_rating=round(fb['Overall Rating'].mean(), 2),
           cert_rating=round(na['Certificate Rating'].mean(), 2),
           pct_5star=round((fb['Overall Rating'] == 5).mean() * 100, 1),
           show_rate=round((len(na) + len(amz)) / (len(pay) + len(comp)) * 100, 1))
kpi['visits_per_visitor'] = round(kpi['booth_visits'] / kpi['booth_visitors'], 1)
_bv = bv.dropna(subset=['Attendee ID']).copy(); _bv['aid'] = _bv['Attendee ID'].astype(int)
_tp = pd.concat([_bv[['aid', 'Booth Name']].rename(columns={'Booth Name': 'spot'}).drop_duplicates(),
                 zpairs[['attendee_id', 'booth_name']].rename(columns={'attendee_id': 'aid', 'booth_name': 'spot'})])
per_tp = _tp.groupby('aid').spot.nunique()
_em = pd.concat([_bv[['aid', 'Email']], zpairs[['attendee_id', 'email']].rename(columns={'attendee_id': 'aid', 'email': 'Email'})])
_em['e'] = low(_em.Email)
engaged_checked = int(_em[_em.e.isin(attended_emails)].aid.nunique())
kpi.update(zone_visits=len(zpairs), zone_visitors=int(zpairs.attendee_id.nunique()), zones=int(za.booth_name.nunique()),
           keynote_am=int((zs.booth_name == 'Keynote Entry before 9:30 AM').sum()),
           keynote_pm=int((zs.booth_name == 'Keynote Enter 1:45 to 2:15 PM').sum()),
           profiles=int((zs.booth_name == 'Complete Profile').sum()),
           welcome_scans=int((zs.booth_name == 'Welcome & Registration').sum()),
           floor_visits=len(bv) + len(zpairs), engaged=int(per_tp.size), engaged_checked_in=engaged_checked,
           engaged_pct=round(engaged_checked / kpi['checked_in'] * 100, 1), spots_per_person=round(per_tp.mean(), 1),
           badges_event_day=int((pd.to_datetime(na['Mark Print Time (IST)'], format='%d %b %Y, %I:%M %p', errors='coerce').dt.date == pd.Timestamp('2026-12-10').date()).sum()),
           players_not_checked_in=int((~low(lb.Email).isin(attended_emails)).sum()),
           feedback_rate=round(len(fb) / len(na) * 100, 1))
save('kpis', [kpi], [ATT, REG, ENG, CSV, ZON])
save('funnel', [
    {"stage": "Registered", "people": len(tr)},
    {"stage": "Bought a ticket", "people": len(pay)},
    {"stage": "Played the venue game", "people": len(lb)},
    {"stage": "Badge printed at check-in", "people": len(na) + len(amz)},
    {"stage": "Collected certificate", "people": kpi['certificates']},
], [ATT, REG])

# --- registrations per day
tr['d'] = pd.to_datetime(tr['Registered At (IST)'], format='%d %b %Y, %I:%M %p').dt.date
d = tr.groupby('d').size().reindex(pd.date_range(tr.d.min(), tr.d.max()).date, fill_value=0)
cum = d.cumsum()
save('reg_daily', [{"date": str(k), "registrations": int(v), "cumulative": int(cum[k])} for k, v in d.items()], [REG])

# --- segments: registered -> checked in -> played
lab = {'seller': 'Amazon sellers', 'Amazon Employee': 'Amazon employees', 'entrepreneur': 'Entrepreneurs',
       'others': 'Others', 'smbhav partner': 'Smbhav partners', 'student': 'Students', 'cultivator': 'Others',
       'aws client': 'Others'}
tr['seg'] = tr.Type.map(lab).fillna('Others'); tr['e'] = low(tr.Email)
played = set(low(lb.Email))
seg = tr.groupby('seg').agg(registered=('e', 'size'),
                             checked_in=('e', lambda s: int(s.isin(attended_emails).sum())),
                             played=('e', lambda s: int(s.isin(played).sum()))).reset_index()
seg['show_pct'] = (seg.checked_in / seg.registered * 100).round(1)
seg = seg.sort_values('registered', ascending=False)
save('segments', [{"segment": r.seg, "registered": int(r.registered), "checked_in": int(r.checked_in),
                   "played": int(r.played), "show_pct": float(r.show_pct)} for r in seg.itertuples()], [REG, ATT])

# --- ticket mix
cp = pd.to_numeric(pay['Coupon %'], errors='coerce')
save('ticket_mix', [
    {"ticket": "Paid full price", "people": int(cp.isna().sum())},
    {"ticket": "Paid with 50% coupon", "people": int((cp == 50).sum())},
    {"ticket": "Paid with 20% coupon", "people": int((cp == 20).sum())},
    {"ticket": "100% coupon", "people": int((cp >= 99).sum())},
    {"ticket": "Complimentary invite", "people": len(comp)},
], [REG])

# --- check-in arrival curve (badge prints, 15 min)
t = pd.to_datetime(na['Mark Print Time (IST)'], format='%d %b %Y, %I:%M %p', errors='coerce').dropna()
t = t[t.dt.date == pd.Timestamp('2026-12-10').date()]
b = t.dt.floor('15min').value_counts().sort_index()
b = b.reindex(pd.date_range(b.index.min(), b.index.max(), freq='15min'), fill_value=0)
save('checkins', [{"time": k.strftime('%H:%M'), "badges": int(v)} for k, v in b.items()], [ATT])

# --- booths
def clean(n):
    n = n.replace('Simlified', 'Simplified').replace('Gold Booth - ', 'Gold Booth ').replace('Automotive-Vehicles', 'Automotive & Vehicles')
    return (n[len('Gold Booth '):], 'Gold booth') if n.startswith('Gold Booth ') else (n, 'Partner booth')
bv10[['booth', 'tier']] = bv10['Booth Name'].apply(lambda n: pd.Series(clean(n)))
bs = bv10.groupby(['booth', 'tier']).agg(visits=('Attendee ID', 'size'), visitors=('Attendee ID', 'nunique')).reset_index().sort_values('visits', ascending=False)
save('booths', [{"booth": r.booth, "tier": r.tier, "visits": int(r.visits), "visitors": int(r.visitors)} for r in bs.itertuples()], [ATT])
day = bv10[bv10.t.dt.date == pd.Timestamp('2026-12-10').date()]
day = day[(day.t.dt.hour >= 8) & (day.t.dt.hour <= 18)]
hm = day.groupby(['booth', day.t.dt.hour]).size()
save('booth_heat', [{"booth": bo, "hour": int(h), "visits": int(v)} for (bo, h), v in hm.items()], [ATT])
per = bv10.groupby('Attendee ID')['booth'].nunique()
bins = [(1, 1, '1'), (2, 3, '2–3'), (4, 6, '4–6'), (7, 10, '7–10'), (11, 15, '11–15'), (16, 99, '16+')]
save('booths_per_person', [{"booths": l, "people": int(((per >= a) & (per <= z)).sum())} for a, z, l in bins], [ATT])

# --- WhatsApp-tracked activities
eng['h'] = eng['Date & Time'].dt.hour
ez = eng[(eng['Date & Time'].dt.date == pd.Timestamp('2026-12-10').date()) & (eng.Section != 'Seller Café') & eng.h.between(8, 18)]
ez = ez[ez['First message to this guest in this activity'] == 1]
ah = ez.groupby(['Activity', 'h']).size()
save('activity_heat', [{"activity": a, "hour": int(h), "guests": int(v)} for (a, h), v in ah.items()], [ENG])
ag = eng.groupby(['Section', 'Activity']).agg(guests=('Phone Number', 'nunique'), messages=('Phone Number', 'size'),
                                              read=('Read (1 = read)', 'sum')).reset_index()
ag['read_pct'] = (ag.read / ag.messages * 100).round(1)
ag = ag.sort_values('guests', ascending=False)
save('activities', [{"section": r.Section, "activity": r.Activity, "guests": int(r.guests), "messages": int(r.messages),
                     "read_pct": float(r.read_pct)} for r in ag.itertuples()], [ENG])

# --- benefits
bx = ben.benefits.str.split(',').explode().str.strip().value_counts()
save('benefits', [{"benefit": k, "claims": int(v)} for k, v in bx.items()], [CSV])

# --- leaderboard
pb = [(0, 49, '<50'), (50, 99, '50–99'), (100, 199, '100–199'), (200, 299, '200–299'), (300, 499, '300–499'), (500, 799, '500–799'), (800, 9999, '800+')]
save('points_dist', [{"points": l, "players": int(lb.Points.between(a, z).sum())} for a, z, l in pb], [REG])
top = lb.head(10)
save('leaders', [{"rank": int(r.Rank), "name": str(r.Name).title(), "organisation": str(r.Organisation), "points": int(r.Points)} for r in top.itertuples()], [REG])

# --- feedback
dims = [('Overall Rating', 'Overall experience'), ('Business Usefulness', 'Useful for my business'),
        ('Recommend Rating', 'Would recommend'), ('Registration Rating', 'Registration & check-in'),
        ('App Assistant Rating', 'App assistant'), ('Wayfinding Rating', 'Wayfinding'),
        ('Food & Beverage Rating', 'Food & beverage')]
rows = []
for col, l in dims:
    s = na[col].dropna()
    rows.append({"dimension": l, "avg": round(s.mean(), 2), "n": int(len(s)), **{f"r{i}": int((s == i).sum()) for i in range(1, 6)},
                 "pct_top2": round((s >= 4).mean() * 100, 1)})
s = na['Certificate Rating'].dropna()
rows.insert(0, {"dimension": "Certificate moment", "avg": round(s.mean(), 2), "n": int(len(s)),
                **{f"r{i}": int((s == i).sum()) for i in range(1, 6)}, "pct_top2": round((s >= 4).mean() * 100, 1)})
save('ratings', rows, [ATT])
LBL = {'main_stage': 'Main stage', 'ai_academy': 'AI Academy', 'networking': 'Networking', 'seller_cafe': 'Seller Café',
       'seller_mixer_awards': 'Seller Mixer & Awards', 'seller_square': 'Seller Square', 'ai_verse': 'AI Verse',
       'master_classes': 'Master classes', 'food_beverage': 'Food & beverage', 'crowds_queues': 'Crowds & queues',
       'session_content': 'Session content', 'nothing': 'Nothing — all good', 'wayfinding': 'Wayfinding',
       'app_assistant': 'App assistant', 'registration_check_in': 'Registration & check-in', 'sound_visibility': 'Sound & visibility'}
nice = lambda k: LBL.get(k, k.replace('_', ' ').capitalize())
bp = na['Best Parts'].dropna().str.split(',').explode().str.strip().value_counts()
save('best_parts', [{"part": nice(k), "mentions": int(v)} for k, v in bp.items()], [ATT])
im = na['Improvements'].dropna().str.split(',').explode().str.strip().value_counts()
save('improvements', [{"area": nice(k), "mentions": int(v)} for k, v in im.items()], [ATT])

# --- activity zones from scans
zt = zpairs.groupby('booth_name').agg(visitors=('attendee_id', 'size')).reset_index().sort_values('visitors', ascending=False)
scans = za.groupby('booth_name').size()
save('zones', [{"zone": r.booth_name, "visitors": int(r.visitors), "scans": int(scans[r.booth_name])} for r in zt.itertuples()], [ZON])
zd = zpairs[(zpairs.t.dt.date == pd.Timestamp('2026-12-10').date()) & zpairs.t.dt.hour.between(8, 18)]
zh = zd.groupby(['booth_name', zd.t.dt.hour]).size()
save('zone_heat', [{"zone": z, "hour": int(h), "visitors": int(v)} for (z, h), v in zh.items()], [ZON])
kn = zs[zs.booth_name.str.startswith('Keynote') & (zs.t.dt.date == pd.Timestamp('2026-12-10').date())].copy()
kn['session'] = kn.booth_name.map({'Keynote Entry before 9:30 AM': 'Morning keynote', 'Keynote Enter 1:45 to 2:15 PM': 'Afternoon keynote'})
kb = kn.groupby(['session', kn.t.dt.floor('15min')]).size().unstack(0, fill_value=0)
kb = kb.reindex(pd.date_range(kb.index.min(), kb.index.max(), freq='15min'), fill_value=0)
save('keynote_entries', [{"time": k.strftime('%H:%M'), "morning": int(r.get('Morning keynote', 0)), "afternoon": int(r.get('Afternoon keynote', 0))} for k, r in kb.iterrows()], [ZON])
tb = [(1, 2, '1–2'), (3, 4, '3–4'), (5, 7, '5–7'), (8, 10, '8–10'), (11, 15, '11–15'), (16, 99, '16+')]
save('spots_per_person', [{"spots": l, "people": int(per_tp.between(a, z).sum())} for a, z, l in tb], [ATT, ZON])
print(json.dumps(kpi, indent=1))
