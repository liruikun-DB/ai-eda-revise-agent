import json
files = {
 "C5205141": r"D:\LCEDA\ai-eda-revise-agent\out\plan-u1.json",
 "C6186": r"D:\LCEDA\ai-eda-revise-agent\out\plan-u1-c6186.json",
 "C725791": r"D:\LCEDA\ai-eda-revise-agent\out\REV-20261220-03-plan.json",
}
for k,f in files.items():
    d = json.load(open(f, encoding="utf-8-sig"))
    print("=====", k, "keys", list(d.keys())[:12])
    cs = d.get("candidates") or []
    for c in cs:
        if c.get("lcsc") == k or len(cs)==1:
            print(" verdict", c.get("verdict"), "| desc", c.get("description"), "| mfr", c.get("manufacturerPart"), c.get("manufacturer"), "| fp", c.get("supplierFootprint"), c.get("footprintName"), "| pinCount", c.get("pinCount"), "sameName", c.get("sameNameCount"))
            for m in c.get("mapping", []):
                print("   ", m.get("pin"), "|", m.get("from"), "→", m.get("net"), "|", m.get("to"), m.get("toName"), "|", m.get("status"))
            for it in c.get("issues", [])[:4]:
                print("   issue:", it.get("severity"), it.get("pin"), it.get("code"), it.get("message")[:90])
    print(" recommend:", str(d.get("recommendation"))[:200])
    print(" summary:", str(d.get("summary"))[:300])
    print(" warnings:", str(d.get("warnings"))[:240])
