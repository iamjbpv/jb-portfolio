"""Generate fictional demo data for the hospitalv3 (hemodialysis clinic) portfolio demo.

Every name, address, number and clinical value here is made up. The real SQL dumps in the project are
never read for data; only their table structure is loaded.

Usage: python -I scripts/hospitalv3_seed.py > seed.sql
Demo login (local only, used by the exporter): user "demo", password "demo".
"""
import datetime as dt
import random

rng = random.Random(20240312)
TODAY = dt.date(2024, 3, 12)


def q(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, (dt.date, dt.datetime)):
        return "'" + v.isoformat(sep=" ") + "'" if isinstance(v, dt.datetime) else "'" + v.isoformat() + "'"
    return "'" + str(v).replace("\\", "\\\\").replace("'", "''") + "'"


out = ["SET SESSION sql_mode='';", "SET NAMES latin1;"]


def insert(table, rows):
    if not rows:
        return
    cols = list(rows[0].keys())
    vals = ",\n".join("(" + ",".join(q(r.get(c)) for c in cols) + ")" for r in rows)
    out.append(f"INSERT INTO `{table}` (`" + "`,`".join(cols) + f"`) VALUES\n{vals};")


# ---------------------------------------------------------------- clinic, users, rights
insert("companyinfo", [{
    "company": "Sample Dialysis Center", "address": "123 Rizal Ave., Sample City",
    "tinNo": "000-000-000-000", "serial": "DEMO-0001", "registeredTo": "Sample Dialysis Center",
    "registeredDate": dt.date(2017, 1, 9), "is_vatted": 0,
}])

insert("user_groups", [
    {"user_group_id": 1, "user_group": "Super User", "user_group_desc": "Full access to every module", "date_created": dt.datetime(2017, 1, 9, 8, 0)},
    {"user_group_id": 2, "user_group": "Physician", "user_group_desc": "Medical records, orders and prescriptions", "date_created": dt.datetime(2017, 1, 9, 8, 5)},
    {"user_group_id": 3, "user_group": "Nurse", "user_group_desc": "Treatment sheets and visiting records", "date_created": dt.datetime(2017, 1, 9, 8, 10)},
    {"user_group_id": 4, "user_group": "Billing", "user_group_desc": "Patient billing and services", "date_created": dt.datetime(2017, 1, 9, 8, 15)},
])

RIGHT_COLS = [
    "patientinfo", "prescription", "medlab", "billing", "visiting", "medabstract", "nephro", "labreport",
    "medcert", "patientref", "services", "servicedesc", "useraccount", "usergroup",
]
def rights(group_id, allowed):
    row = {"user_rights_id": group_id, "user_group_id": group_id}
    for name in RIGHT_COLS:
        on = 1 if (allowed == "all" or name in allowed) else 0
        for act in ("view", "create", "edit", "delete"):
            row[f"right_{name}_{act}"] = on
    row.update({"right_clinicaldb_view": 1, "right_clinicaldb_create": 1, "right_clinicaldb_edit": 1})
    return row
insert("user_rights", [
    rights(1, "all"),
    rights(2, {"patientinfo", "prescription", "medlab", "visiting", "medabstract", "nephro", "labreport", "medcert", "patientref"}),
    rights(3, {"patientinfo", "visiting", "medlab", "patientref"}),
    rights(4, {"billing", "services", "servicedesc", "patientref"}),
])

USERS = [
    # id, username, first, middle, last, group, avatar
    (1, "demo", "Demo", "", "Administrator", 1, "assets/dist/img/avatar5.png"),
    (2, "msantos", "Maria", "L.", "Santos", 2, "assets/dist/img/avatar3.png"),
    (3, "jreyes", "Jose", "M.", "Reyes", 2, "assets/dist/img/avatar.png"),
    (4, "acruz", "Ana", "P.", "Cruz", 3, "assets/dist/img/avatar2.png"),
    (5, "rdelacruz", "Ramon", "T.", "Dela Cruz", 3, "assets/dist/img/avatar04.png"),
    (6, "lgarcia", "Liza", "C.", "Garcia", 4, "assets/dist/img/avatar2.png"),
]
insert("user_accounts", [{
    "user_id": uid, "user_name": uname, "user_pword": "SHA1:demo" if uname == "demo" else "SHA1:disabled",
    "user_fname": fn, "user_mname": mn, "user_lname": ln, "user_address": "Sample City",
    "user_email": f"{uname}@example.com", "user_mobile": "0900-000-00%02d" % uid, "user_telephone": "",
    "user_bdate": dt.date(1980 + uid, uid, 10 + uid), "user_group_id": gid, "photo_path": photo,
    "is_active": 1, "is_deleted": 0, "date_created": dt.date(2017, 1, 9), "date_modified": dt.date(2017, 1, 9),
} for uid, uname, fn, mn, ln, gid, photo in USERS])
# Passwords are hashed by MySQL so the generator never stores a real hash format by hand.
out.append("UPDATE user_accounts SET user_pword = SHA1('demo') WHERE user_pword = 'SHA1:demo';")
out.append("UPDATE user_accounts SET user_pword = SHA1(UUID()) WHERE user_pword = 'SHA1:disabled';")

# ---------------------------------------------------------------- services
SERVICES = [
    # desc (max 20 chars), remarks, code, amount
    ("Hemodialysis", "Per session", "HD-001", 2600.00),
    ("Dialyzer", "Reuse allowed", "DZ-001", 1200.00),
    ("Consultation", "Nephrologist", "CN-001", 500.00),
    ("CBC", "Hematology", "LB-001", 250.00),
    ("Blood Chemistry", "BUN, Crea, K, Na", "LB-002", 950.00),
    ("Erythropoietin 4000u", "Injection", "MD-001", 1100.00),
    ("Heparin", "Per vial", "MD-002", 350.00),
    ("Iron Sucrose", "IV", "MD-003", 780.00),
    ("12L ECG", "Imaging", "IM-001", 400.00),
    ("Chest X-ray PA", "Imaging", "IM-002", 450.00),
]
insert("ref_service_desc", [{
    "ref_service_desc_id": i + 1, "service_desc": d, "remarks": r, "date_created": dt.date(2017, 1, 10),
    "created_by": 1, "is_deleted": 0,
} for i, (d, r, _c, _a) in enumerate(SERVICES)])
insert("ref_services", [{
    "ref_services_id": i + 1, "code": c, "ref_service_desc_id": i + 1, "amount": a, "note": r,
    "date_created": dt.date(2017, 1, 10), "created_by": 1, "is_deleted": 0,
} for i, (_d, r, c, a) in enumerate(SERVICES)])

# ---------------------------------------------------------------- patients
FIRST_M = ["Antonio", "Benjamin", "Carlos", "Danilo", "Eduardo", "Fernando", "Gregorio", "Hernan"]
FIRST_F = ["Aurora", "Beatriz", "Carmela", "Dolores", "Estela", "Felisa", "Gloria", "Herminia"]
LAST = ["Aquino", "Bautista", "Castillo", "Domingo", "Espiritu", "Flores", "Gonzales", "Hernandez",
        "Ignacio", "Jimenez", "Lopez", "Mendoza", "Navarro", "Ocampo", "Pascual", "Quiambao"]
MIDDLE = ["A.", "B.", "C.", "D.", "E.", "G.", "M.", "R.", "S.", "V."]
BARANGAYS = ["San Roque", "San Isidro", "Santa Cruz", "San Vicente", "Poblacion", "San Jose", "Santo Nino"]
PHYSICIANS = ["Dr. Maria Santos", "Dr. Jose Reyes"]
DIAGNOSES = [
    "End-stage renal disease secondary to diabetic nephropathy",
    "Chronic kidney disease stage 5, hypertensive nephrosclerosis",
    "Chronic glomerulonephritis, on maintenance hemodialysis",
    "Obstructive uropathy, post-op, for regular hemodialysis",
]

patients, treatments, visits, bills, bill_items = [], [], [], [], []
rx, rx_items, labs, lab_reports, abstracts, nephro, clinical, certs = [], [], [], [], [], [], [], []
ids = {k: 0 for k in ("treat", "visit", "bill", "bitem", "rx", "rxi", "lab", "lrep", "abs", "neph", "clin", "cert")}
def nid(k):
    ids[k] += 1
    return ids[k]

used = set()
for pid in range(1, 15):
    female = pid % 2 == 0
    while True:
        first = rng.choice(FIRST_F if female else FIRST_M)
        last = rng.choice(LAST)
        if (first, last) not in used:
            used.add((first, last))
            break
    age = rng.randint(34, 76)
    bdate = dt.date(TODAY.year - age, rng.randint(1, 12), rng.randint(1, 28))
    created = TODAY - dt.timedelta(days=rng.randint(120, 900))
    diag = rng.choice(DIAGNOSES)
    physician = rng.choice(PHYSICIANS)
    patients.append({
        "ref_patient_id": pid, "first_name": first, "middle_name": rng.choice(MIDDLE), "last_name": last,
        "sex": "Female" if female else "Male", "bdate": bdate.strftime("%m/%d/%Y"), "age": age,
        "ref_note": rng.choice(["Mon-Wed-Fri shift", "Tue-Thu-Sat shift", "Twice weekly", "New patient"]),
        "telephone": "", "mobile": "0900-000-%04d" % (1000 + pid),
        "address": f"Brgy. {rng.choice(BARANGAYS)}, Sample City",
        "date_created": created, "date_modified": created, "created_by": 1, "is_deleted": 0,
        "guardian_name": f"{rng.choice(FIRST_F + FIRST_M)} {last}", "guardian_mobile": "0900-000-%04d" % (2000 + pid),
        "guardian_telephone": "", "guardian_address": "Sample City", "ref_relationship_id": 1,
        "civil_status": rng.choice(["Married", "Single", "Widowed"]),
        "height": str(rng.randint(150, 178)), "weight": str(rng.randint(48, 86)),
        "blood_type": rng.choice(["O+", "A+", "B+", "AB+", "O-"]), "email": f"patient{pid}@example.com",
        "occupation": rng.choice(["Retired", "Teacher", "Farmer", "Vendor", "Driver", "Homemaker", "Clerk"]),
        "company_name": "",
    })

    dry = round(rng.uniform(48, 80), 1)
    for n in range(rng.randint(3, 5)):
        day = TODAY - dt.timedelta(days=2 + n * rng.choice([2, 3, 4]))
        pre = round(dry + rng.uniform(1.2, 3.4), 1)
        post = round(dry + rng.uniform(0.0, 0.6), 1)
        arrived = dt.datetime.combine(day, dt.time(rng.choice([6, 7, 11, 12]), rng.choice([0, 15, 30])))
        treatments.append({
            "patient_info_id": nid("treat"), "ref_patient_id": pid, "attending_physc": physician,
            "treatment_no": "TR-%06d-%d" % (ids["treat"], day.year), "cash": 0, "philhealth": 1, "pcso": int(n == 0),
            "age": str(age), "sex": "Female" if female else "Male", "height": patients[-1]["height"],
            "dry_weight": str(dry), "pre_hd_weight": str(pre), "post_hd_weight": str(post),
            "weight_gain": str(round(pre - dry, 1)), "uf_goal": str(round((pre - dry) * 1000)),
            "duration": "4 hrs", "dialyzer": rng.choice(["F8", "FX80", "Elisio 17H"]), "dialyzer_type": "High flux",
            "no_of_use": str(rng.randint(1, 8)), "hepatitis_status": "Negative",
            "qb": str(rng.choice([250, 280, 300])), "qd": "500", "na": "138", "kcl": "2", "glucose": "100",
            "bicarbonate": "35", "temp": "36.5",
            "prehd_stat": "Ambulatory", "prehd_date_time_arrived": arrived,
            "prehd_bp": f"{rng.randint(130, 170)}/{rng.randint(70, 100)}", "prehd_hr": str(rng.randint(68, 96)),
            "prehd_rr": str(rng.randint(16, 22)), "prehd_temp": "36.%d" % rng.randint(3, 9),
            "prehd_lungs_clear": 1, "prehd_edema_none": int(rng.random() > 0.3), "prehd_edema_pedal": int(rng.random() > 0.7),
            "prehd_gastro_good_appetite": 1, "prehd_problems_none": 1,
            "prehd_vascularaccess_avf": 1, "prehd_with_bruit": 1, "prehd_thrill_strong": 1,
            "primed_by": "Ana Cruz", "hooked_by": "Ramon Dela Cruz",
            "posthd_stat": "Stable", "posthd_date_time_discharged": arrived + dt.timedelta(hours=4, minutes=15),
            "posthd_bp": f"{rng.randint(120, 145)}/{rng.randint(70, 90)}", "posthd_hr": str(rng.randint(66, 90)),
            "posthd_rr": str(rng.randint(16, 20)), "posthd_temp": 36,
            "posthd_lungs_clear": 1, "posthd_edema_none": 1, "posthd_no_bleeding": 1, "posthd_aseptically_dressed": 1,
            "discharge_type": "Home", "discharge_type_date": day, "terminated_by": "Ana Cruz",
            "nephrorecorddate": day, "epoatin": "4000u", "created_by": 4, "date_created": day, "date_modified": day,
            "is_deleted": 0,
        })

    for n in range(rng.randint(2, 3)):
        vday = TODAY - dt.timedelta(days=7 + n * 30)
        visits.append({
            "patient_visiting_record_id": nid("visit"), "ref_patient_id": pid, "visiting_date": vday,
            "visiting_note": rng.choice(["Monthly review", "Follow-up after lab results", "Complains of leg cramps", "Routine check"]),
            "visiting_diagnostics": "ESRD on HD", "visiting_findings": rng.choice(["Stable, no edema", "Mild pedal edema", "BP well controlled", "Hgb slightly low"]),
            "treatment": rng.choice(["Continue current regimen", "Adjust EPO to 4000u 2x/week", "Reduce dry weight by 0.5kg", "Start iron sucrose"]),
            "visiting_remarks": "Seen by " + physician, "next_visit_date": vday + dt.timedelta(days=30),
            "created_by": 2, "is_deleted": 0,
        })

    for n in range(rng.randint(1, 3)):
        bday = TODAY - dt.timedelta(days=3 + n * 14)
        bid = nid("bill")
        bills.append({"patient_billing_id": bid, "billing_date": bday, "created_by": 6, "is_deleted": 0,
                      "ref_patient_id": pid, "billing_code": "BR-%06d-%d" % (bid, bday.year)})
        for sid in [1, 2] + rng.sample(range(3, len(SERVICES) + 1), rng.randint(1, 3)):
            qty = 1 if sid != 7 else rng.randint(1, 2)
            amt = SERVICES[sid - 1][3]
            bill_items.append({"patient_billing_items_id": nid("bitem"), "patient_billing_id": bid, "qty": qty,
                               "amount": amt, "total": round(qty * amt, 2), "ref_service_desc_id": sid})

    MEDS = [("Calcium carbonate 500mg", "1", "1", "1", ""), ("Folic acid 5mg", "1", "", "", ""),
            ("Amlodipine 10mg", "1", "", "", ""), ("Losartan 50mg", "", "", "1", ""),
            ("Sevelamer 800mg", "1", "1", "1", ""), ("Vitamin B complex", "1", "", "", ""),
            ("Atorvastatin 20mg", "", "", "", "1"), ("Ferrous sulfate 325mg", "1", "", "", "")]
    for n in range(rng.randint(1, 2)):
        pday = TODAY - dt.timedelta(days=10 + n * 45)
        rid = nid("rx")
        rx.append({"patient_prescription_id": rid, "ref_patient_id": pid, "is_deleted": 0,
                   "prescription_code": "RX-%06d-%d" % (rid, pday.year), "date_prescribed": pday,
                   "created_by": 2, "date_created": pday, "date_modified": pday})
        for med, am, nn, pm, bed in rng.sample(MEDS, rng.randint(3, 5)):
            rx_items.append({"patient_prescription_items_id": nid("rxi"), "patient_prescription_id": rid,
                             "medication": med, "qty": str(30 * max(1, sum(bool(x) for x in (am, nn, pm, bed)))),
                             "Am": am, "Nn": nn, "Pm": pm, "Bedtime": bed, "remarks": rng.choice(["After meals", "With meals", "", "Take on non-HD days"])})

    for n in range(rng.randint(1, 2)):
        lday = TODAY - dt.timedelta(days=20 + n * 30)
        labs.append({"patient_lab_id": nid("lab"), "date_lab": lday, "ref_patient_id": pid, "created_by": 4, "is_deleted": 0,
                     "results": rng.choice(["Hgb 10.2 g/dL, K 5.1", "BUN 68, Crea 8.9", "Hgb 9.6 g/dL", "Phos 5.8, Ca 8.7"]),
                     "photo_path": None})
        lab_reports.append({"patient_lab_report_id": nid("lrep"), "ref_patient_id": pid, "lab_report_date": lday,
                            "is_deleted": 0, "created_by": 2, "hm_cbc": 1, "chem_bun": 1, "chem_creatinine": 1,
                            "chem_na": 1, "chem_k": 1, "chem_phosporus": int(n == 0), "chem_albumin": int(n == 0),
                            "chem_specify": "Monthly HD labs", "imag_12lecg": int(n == 0), "imag_cxrpa": 0,
                            "sentence1": "Please do monthly laboratories on or before the next session.",
                            "sentence2": "Fasting not required except FBS."})

    abstracts.append({"patient_medical_abstract_id": nid("abs"), "ref_patient_id": pid, "created_by": 2,
                      "cs": "Sample Dialysis Center", "case_no": "CS-%05d" % (pid * 37),
                      "diag_chronic_kidney_disease": 1, "diag_end_stage": 1, "diag_hypertension": int(rng.random() > 0.3),
                      "diag_diabetic": int("diabetic" in diag), "treat_hemo": 1, "treat_three_times_a_week": int(pid % 3 != 0),
                      "treat_two_times_a_week": int(pid % 3 == 0), "med_eprex": 1, "med_4000units": 1, "med_two_times_a_week": 1,
                      "med_cal_carbo": 1, "med_cal_carbo_tid": 1, "med_folic_acid": 1, "med_folic_acid_od": 1,
                      "med_amlodipine": 1, "med_amlodipine_mg": "10", "med_amlodipine_od": 1,
                      "med_others_med": "", "med_recommendations": "Continue maintenance hemodialysis. Strict fluid and potassium restriction.",
                      "med_medications_no": "5"})
    nephro.append({"patient_nephro_id": nid("neph"), "ref_patient_id": pid, "created_by": 2,
                   "nephro_diagnosis": diag, "inc_freq_3x": "Yes" if pid % 3 == 0 else "", "upd_medical_sheet": "Yes",
                   "shift_eprex_4000": "Yes", "iv_sc_2weeks": "SC", "upd_medication": "Yes", "mod_anticoag": "",
                   "give_uhf": "Yes", "give_uhf_units": "1000", "give_uhf_units_bolus": "2000",
                   "please_do_monthly": "CBC, BUN, Crea, Na, K", "on_or_before": (TODAY + dt.timedelta(days=14)).isoformat(),
                   "others_orders": "Monitor BP every hour", "more_details1": "", "more_details2": ""})
    clinical.append({"patient_clinical_id": nid("clin"), "ref_patient_id": pid, "created_by": 2, "is_deleted": 0,
                     "clinical_diagnostics": diag, "clinical_treatment": "Maintenance hemodialysis, 4 hours per session",
                     "clinical_medication": "Erythropoietin 4000u SC 2x/week; calcium carbonate; folic acid",
                     "clinical_remarks": "Stable"})
    certs.append({"patient_medical_certificate_id": nid("cert"), "ref_patient_id": pid, "created_by": 2, "is_deleted": 0,
                  "medical_date": TODAY - dt.timedelta(days=5),
                  "medical_diagnostics": f"{diag}. Patient is undergoing hemodialysis at this center."})

insert("ref_patient", patients)
insert("patient", treatments)
insert("patient_visiting_record", visits)
insert("patient_billing", bills)
insert("patient_billing_items", bill_items)
insert("patient_prescription", rx)
insert("patient_prescription_items", rx_items)
insert("patient_lab", labs)
insert("patient_lab_report", lab_reports)
insert("patient_medical_abstract", abstracts)
insert("patient_nephro", nephro)
insert("patient_clinical", clinical)
insert("patient_medical_certificate", certs)

insert("wall_post", [
    {"wall_post_id": 1, "post_content": "Reminder: monthly labs for the Mon-Wed-Fri shift are due this week.", "user_id": 2, "date": dt.datetime(2024, 3, 11, 7, 45)},
    {"wall_post_id": 2, "post_content": "Machine 4 is back from preventive maintenance and ready for use.", "user_id": 5, "date": dt.datetime(2024, 3, 10, 14, 20)},
    {"wall_post_id": 3, "post_content": "New dialyzer stock (FX80) arrived. Please log reuse counts.", "user_id": 4, "date": dt.datetime(2024, 3, 8, 9, 5)},
    {"wall_post_id": 4, "post_content": "PhilHealth claims for February have been submitted.", "user_id": 6, "date": dt.datetime(2024, 3, 6, 16, 30)},
])
insert("todo_list", [
    {"todo_list_id": 1, "todo_content": "Review lab results for afternoon shift", "user_id": 1, "is_done": 0, "is_deleted": 0},
    {"todo_list_id": 2, "todo_content": "Update dialyzer reuse log", "user_id": 1, "is_done": 1, "is_deleted": 0},
    {"todo_list_id": 3, "todo_content": "Prepare PhilHealth claim summary", "user_id": 1, "is_done": 0, "is_deleted": 0},
    {"todo_list_id": 4, "todo_content": "Schedule water treatment check", "user_id": 1, "is_done": 0, "is_deleted": 0},
])

print("\n".join(out))
