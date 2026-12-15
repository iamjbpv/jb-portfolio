"""Made-up data for the BlkOwnedShops demo. Every business, person, number and review is fictional.

Usage: imported by export_blackownedshop.py; build() returns the dict the Blade pages are rendered with.
Images are the stock photos that already ship with the site.
"""

HOURS = {
    "shop": ["9:00 am - 7:00 pm"] * 5 + ["10:00 am - 6:00 pm", "Closed"],
    "food": ["11:00 am - 9:00 pm"] * 4 + ["11:00 am - 10:00 pm"] * 2 + ["12:00 pm - 8:00 pm"],
    "early": ["6:00 am - 8:00 pm"] * 5 + ["7:00 am - 5:00 pm", "8:00 am - 2:00 pm"],
    "office": ["8:00 am - 5:00 pm"] * 5 + ["Closed", "Closed"],
}
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

AMENITIES = {
    "Free Parking": "fas fa-car", "Accepts Credit Cards": "far fa-credit-card", "Free Delivery": "fas fa-truck",
    "Free Wifi": "fas fa-wifi", "Pets Allowed": "fas fa-paw", "Wheelchair Accessible": "fas fa-wheelchair",
    "By Appointment": "far fa-calendar-check", "Takeout": "fas fa-shopping-bag",
}

CATEGORIES = [
    ("Restaurant", "boxes/1239.png"), ("Shopping", "boxes/14029@2x.png"), ("Food", "boxes/342@2x.png"),
    ("Active Life", "boxes/32175@2x.png"), ("Beauty and Spa's", "boxes/12930@2x.png"),
    ("Automotive", "boxes/395161-PCH2OT-316@2x.png"), ("Home Services", "boxes/48891@2x.png"),
    ("Health and Medical", "boxes/7575@2x.png"), ("Professional Services", "hero/3061879.jpg"),
]

G = "gallery/%d.png"
# name, category, address, phone end, (lat, lng), logo colour, hours, amenities, photos, about, story, team
BUSINESSES = [
    ("Golden Spoon Kitchen", "Restaurant", "118 Sample Ave, Columbus, OH 43215", "0101", (39.9656, -83.0007), "#b45309", "food",
     ["Free Parking", "Accepts Credit Cards", "Takeout", "Wheelchair Accessible"],
     ["business/sample.png", "boxes/1239.png", G % 6, "business/sample-biz1.png", G % 5, G % 7],
     "Slow-cooked soul food in a room made for long dinners.\n\nThe menu changes with the season, but the short ribs, the greens and the peach cobbler never leave. Walk in for lunch, or book a table for the family on Sunday.",
     "We started with one stove and a Sunday supper club for the neighbors. The club got too big for the living room, so we found a bigger one.",
     [("Marcus Hale", "Founder and Chef", 1), ("Renee Hale", "Co-Founder", 2)]),
    ("Corner Basket Grocery", "Food", "402 Example St, Columbus, OH 43205", "0102", (39.9589, -82.9712), "#15803d", "early",
     ["Free Delivery", "Accepts Credit Cards", "Free Parking"],
     ["boxes/342@2x.png", "boxes/component.png", G % 8, G % 3, G % 2, G % 4],
     "A full neighborhood grocery with fresh produce every morning.\n\nOrder by phone before noon and we deliver the same day within three miles.",
     "The nearest supermarket used to be two buses away. We opened the Corner Basket so nobody on our street has to plan a day around buying vegetables.",
     [("Denise Carter", "Owner", 3), ("Andre Wells", "Store Manager", 4)]),
    ("Fifth Street Shoe Co.", "Shopping", "55 Fifth St, Columbus, OH 43201", "0103", (39.9812, -82.9986), "#7c2d12", "shop",
     ["Accepts Credit Cards", "By Appointment"],
     ["hero/4391.jpg", G % 1, "boxes/14029@2x.png", G % 7],
     "Handmade leather shoes, fitted in person.\n\nChoose a last, a leather and a sole. Your pair is ready in about three weeks, and we resole every pair we sell.",
     "My grandfather repaired shoes for forty years. I learned the trade on his bench, and the bench is still in the shop window.",
     [("Julian Price", "Founder and Shoemaker", 4)]),
    ("Stillwater Day Spa", "Beauty and Spa's", "720 Placeholder Rd, Columbus, OH 43206", "0104", (39.9402, -82.9871), "#0e7490", "shop",
     ["By Appointment", "Free Parking", "Free Wifi"],
     ["boxes/12930@2x.png", G % 5, "resource/resource-inner-banner.png"],
     "Massage, facials and quiet.\n\nEvery visit starts with tea and ends when you are ready to leave. Couples rooms are open on weekends.",
     "Stillwater began as a mobile massage service. Our clients kept asking for a place they could stay a little longer.",
     [("Simone Avery", "Founder", 2), ("Tasha Brooks", "Lead Therapist", 3)]),
    ("Ironside Fitness Club", "Active Life", "31 Demo Blvd, Columbus, OH 43212", "0105", (39.9873, -83.0331), "#1d4ed8", "early",
     ["Free Parking", "Free Wifi", "Wheelchair Accessible"],
     ["boxes/32175@2x.png", G % 7],
     "A no-mirrors gym with coaches on the floor all day.\n\nFirst week is free. Bring shoes and a water bottle, we have the rest.",
     "",
     [("Terrence Cole", "Owner and Head Coach", 1)]),
    ("Eastside Auto Care", "Automotive", "909 Mockingbird Ln, Columbus, OH 43227", "0106", (39.9497, -82.8889), "#b91c1c", "office",
     ["Free Wifi", "Accepts Credit Cards", "By Appointment"],
     ["boxes/395161-PCH2OT-316@2x.png", "boxes/component-4.png"],
     "Honest repairs with photos of every part we replace.\n\nOil changes take thirty minutes. For bigger jobs you get a written price before we pick up a wrench.",
     "", []),
    ("Helping Hands Movers", "Home Services", "264 Template Dr, Columbus, OH 43219", "0107", (40.0034, -82.9311), "#6d28d9", "shop",
     ["Accepts Credit Cards"],
     ["boxes/48891@2x.png", G % 7],
     "Two movers, one truck, one price.\n\nWe pack, carry, and set the sofa where you want it, then move it again when you change your mind.",
     "", [("Calvin Reed", "Owner", 1)]),
    ("Riverside Family Clinic", "Health and Medical", "12 Riverside Sample Dr, Columbus, OH 43221", "0108", (40.0142, -83.0512), "#0f766e", "office",
     ["Wheelchair Accessible", "Free Parking", "By Appointment"],
     ["hero/15563.jpg", "boxes/7575@2x.png"],
     "Family doctors who remember your name.\n\nSame-day visits for children, evening hours on request, and one number to call for everything.",
     "", []),
    ("Main Street Pantry Cafe", "Restaurant", "8 Main Sample St, Columbus, OH 43215", "0109", (39.9571, -82.9925), "#92400e", "early",
     ["Takeout", "Free Wifi", "Pets Allowed"],
     ["hero/hero-bg.png", "boxes/component-2.png", G % 6, G % 5],
     "Coffee, fresh bread and a warm oven from six in the morning.\n\nThe cinnamon rolls come out at seven and are usually gone by nine.",
     "", [("Nadia and Paul Grant", "Owners", 2)]),
    ("Bright Side Boutique", "Shopping", "77 Example Plaza, Columbus, OH 43214", "0110", (40.0419, -83.0187), "#be185d", "shop",
     ["Accepts Credit Cards", "Free Parking"],
     ["boxes/14029@2x.png", "gallery/vid.png", G % 1],
     "Color, color, color.\n\nSmall-batch clothing and bags from twenty independent designers, with new pieces every Friday.",
     "", []),
    ("Northside Business Studio", "Professional Services", "500 Sample Tower, Columbus, OH 43215", "0111", (39.9687, -83.0102), "#334155", "office",
     ["Free Wifi", "By Appointment"],
     ["hero/33158.jpg", "business/business-1.png", "hero/3061879.jpg"],
     "Bookkeeping, taxes and loan papers for small shops.\n\nBring the shoebox of receipts. We have seen worse.",
     "", [("Elaine Foster", "Accountant", 3)]),
]

REVIEWERS = [("Kendra M.", 2), ("Isaiah T.", 1), ("Jordan P.", 3), ("Alicia R.", 2), ("Devon S.", 1), ("Wes K.", 3)]
COMMENTS = [
    ("Exactly what our neighborhood needed. The owners came out to say hello and we ended up staying an hour.", 5),
    ("Friendly from the first phone call. I will be back next month.", 5),
    ("Great work at a fair price. Parking fills up on Saturdays, so come early.", 4),
    ("Second visit and just as good as the first. Told my whole family about it.", 5),
    ("Good experience overall. The wait was a bit long but worth it.", 4),
    ("Solid service and easy to find. Would like longer hours on Sunday.", 3),
]
AGES = [2, 6, 15, 33, 64]  # days ago

RESOURCES = [
    ("Business Support", "hand-shake", "page-banners/resource.png", [
        ("Open a Shop Checklist", "The permits, accounts and insurance a small shop needs before the first sale, in the order to do them."),
        ("One-Page Business Plan", "A template that fits on one page, with notes on what lenders look for first."),
        ("Pricing Workshop", "A two-hour online class on setting prices that cover your time and your costs."),
        ("Find a Storefront", "Questions to ask before you sign a lease, from shop owners who have signed a few.")]),
    ("Grants", "grant", "hero/33158.jpg", [
        ("Small Shop Grant", "Up to $5,000 for equipment or repairs. Opens twice a year."),
        ("New Owner Grant", "For businesses in their first two years. A short form and a ten-minute call."),
        ("Grant Writing Help", "Volunteers read your application and send notes within a week."),
        ("Storefront Improvement Fund", "Matching funds for signs, windows and paint.")]),
    ("Loans", "loan", "hero/3061879.jpg", [
        ("Micro Loans", "Borrow $500 to $10,000 with no collateral and repay within two years."),
        ("Equipment Loans", "Spread the cost of ovens, lifts, chairs or a truck."),
        ("Loan Ready Guide", "The seven papers to collect before you visit any lender."),
        ("Credit Coaching", "Three free sessions with a coach who works with small businesses.")]),
    ("Fundraising", "fundraising", "hero/business-exposure-cta.jpg", [
        ("Run a Community Fundraiser", "A four-week plan, from the first message to the thank-you cards."),
        ("Pitch Night", "Five minutes, one slide, and a room of local investors. Every third Thursday."),
        ("Crowdfunding Basics", "What to prepare before you ask, and how to keep backers in the loop."),
        ("Investor List", "Local funds that back first-time owners.")]),
    ("Women in Business", "girl", "page-banners/contact-us.png", [
        ("Founders Circle", "A monthly table of ten women who own businesses. Share one problem, leave with three ideas."),
        ("Starter Fund for Women", "Seed money and six months of coaching."),
        ("Back to Business", "Help for owners returning after time away with family."),
        ("Women-Owned Certification", "What it opens up, what it costs, and how to apply.")]),
    ("Community", "group", "articles/article-1.png", [
        ("Neighborhood Market Days", "Rent a table for a day and meet the people who live near your shop."),
        ("Volunteer Directory", "People who can help with design, books or a fresh coat of paint."),
        ("Shop Local Week", "Join the map, get a window sticker and a spot in the newsletter."),
        ("Local Partners", "Groups that share space, tools and advice.")]),
    ("Health", "heartbeat", "hero/15563.jpg", [
        ("Cover for Owners", "Plain-language guide to health plans when you are your own employer."),
        ("Free Clinic Days", "Check-ups for owners and staff on the first Monday of the month."),
        ("Stress Line", "Talk to someone who understands running a small business."),
        ("Safe Shop Guide", "A ten-point check for floors, air and lifting.")]),
    ("Mentorship", "mentor", "resource/resource-inner-banner.png", [
        ("Find a Mentor", "Tell us what you are stuck on and we match you with an owner who has been there."),
        ("Become a Mentor", "One hour a month can change how a new shop starts."),
        ("Office Hours", "Drop-in video calls on taxes, hiring and marketing."),
        ("Youth Apprentices", "Host a student for a summer and pass the trade on.")]),
]

ARTICLES = [
    ("Five Habits of Shops That Last", "What owners with ten years behind them do every week, and what they stopped doing.", "articles/article-1.png"),
    ("Your First 100 Customers", "Small, cheap ways to be found by people who live ten minutes away.", "articles/article-2.png"),
    ("Hiring Your First Employee", "Forms, pay and the first-day plan, without the legal fog.", "articles/article-3.png"),
    ("Reading Your Numbers", "Three figures to check every Friday, and what to do when one moves.", "articles/article-4.png"),
]


def slugify(name):
    return "-".join("".join(c if c.isalnum() else " " for c in name.replace("'", "")).lower().split())


def build(root):
    """`root` is the URL the demo is served from, e.g. /projects/blackownedshop."""
    img = lambda p: f"{root}/images/{p}"
    categories = [{"id": i, "name": n, "image_url": img(p)} for i, (n, p) in enumerate(CATEGORIES, 1)]
    cat_id = {c["name"]: c["id"] for c in categories}
    businesses, logos = [], {}
    for n, (name, cat, address, tel, (lat, lng), color, hours, amen, photos, about, story, team) in enumerate(BUSINESSES, 1):
        slug = slugify(name)
        logos[slug] = ("".join(w[0] for w in name.split()[:2]), color)
        reviews = []
        for k in range(3 + n % 3):
            (who, face), (text, stars) = REVIEWERS[(n + k) % 6], COMMENTS[(0, 1, 3)[k] if n % 3 == 0 else (n * 2 + k) % 6]
            reviews.append({"id": n * 10 + k, "name": who, "image_url": img(f"business/person/{face}.png"),
                            "quality": stars, "comment": text, "days_ago": AGES[k]})
        businesses.append({
            "id": n, "category_id": cat_id[cat], "name": name, "slug": slug, "logo": img(f"logos/{slug}.svg"),
            "address": address, "telephone_number": f"(614) 555-{tel}", "website_url": f"www.{slug}.example",
            "latitude": lat, "longitude": lng, "html_content": about, "html_business_story": f"<p>{story}</p>" if story else "",
            "allow_comment": 1, "is_trending": int(n <= 8),
            "amenities": [{"id": i, "name": a, "icon": AMENITIES[a]} for i, a in enumerate(amen, 1)],
            "gallery": [{"id": n * 100 + i, "image_url": img(p)} for i, p in enumerate(photos)],
            "videos": [],
            "team_members": [{"id": i, "name": t, "position": p, "image_url": img(f"team/{f}.png")} for i, (t, p, f) in enumerate(team, 1)],
            "business_hours": [{"day": d, "time_range": t} for d, t in zip(DAYS, HOURS[hours])],
            "reviews": reviews, "reviews_count": len(reviews), "reviews_total_rating": sum(r["quality"] for r in reviews),
        })
    resources = [{"id": i, "name": n, "slug": slugify(n), "image_url": img(f"resource/icons/{icon}.svg"), "banner_url": img(banner),
                  "items": [{"title": t, "description": d, "url": "#"} for t, d in items]}
                 for i, (n, icon, banner, items) in enumerate(RESOURCES, 1)]
    articles = [{"id": i, "title": t, "description": d, "image_url": img(p), "url": "#"} for i, (t, d, p) in enumerate(ARTICLES, 1)]
    return {"categories": categories, "businesses": businesses, "resources": resources, "articles": articles,
            "logos": logos, "collected": 312480, "receipts": 1284}
