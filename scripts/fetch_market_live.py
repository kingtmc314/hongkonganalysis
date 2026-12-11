#!/usr/bin/env python3
"""
Fetch live HK, US, and China stock indices, key blue-chip equities, and FX/commodities
into public/data/hk-market-live.json (static fallback for GitHub Pages & fast initial paint).
"""
import concurrent.futures
import datetime
import json
import urllib.parse
import urllib.request
from pathlib import Path

OUT_FILE = Path(__file__).resolve().parent.parent / "public" / "data" / "hk-market-live.json"
UA = "Mozilla/5.0"

SYMBOLS = [
    {"sym": "^HSI", "market": "hk", "kind": "index", "zh": "恆生指數", "en": "Hang Seng Index"},
    {"sym": "^HSTECH", "market": "hk", "kind": "index", "zh": "恆生科技指數", "en": "Hang Seng Tech"},
    {"sym": "^HSCE", "market": "hk", "kind": "index", "zh": "國企指數", "en": "HSCEI"},
    {"sym": "0700.HK", "market": "hk", "kind": "stock", "zh": "騰訊控股", "en": "Tencent"},
    {"sym": "9988.HK", "market": "hk", "kind": "stock", "zh": "阿里巴巴-W", "en": "Alibaba"},
    {"sym": "0005.HK", "market": "hk", "kind": "stock", "zh": "匯豐控股", "en": "HSBC"},
    {"sym": "1299.HK", "market": "hk", "kind": "stock", "zh": "友邦保險", "en": "AIA"},
    {"sym": "3690.HK", "market": "hk", "kind": "stock", "zh": "美團-W", "en": "Meituan"},
    {"sym": "0388.HK", "market": "hk", "kind": "stock", "zh": "香港交易所", "en": "HKEX"},
    {"sym": "1810.HK", "market": "hk", "kind": "stock", "zh": "小米集團-W", "en": "Xiaomi"},
    {"sym": "1211.HK", "market": "hk", "kind": "stock", "zh": "比亞迪股份", "en": "BYD"},
    {"sym": "0941.HK", "market": "hk", "kind": "stock", "zh": "中國移動", "en": "China Mobile"},
    {"sym": "^GSPC", "market": "us", "kind": "index", "zh": "標普 500", "en": "S&P 500"},
    {"sym": "^IXIC", "market": "us", "kind": "index", "zh": "納斯達克指數", "en": "NASDAQ"},
    {"sym": "^DJI", "market": "us", "kind": "index", "zh": "道瓊斯指數", "en": "Dow Jones"},
    {"sym": "NVDA", "market": "us", "kind": "stock", "zh": "英偉達 NVIDIA", "en": "NVIDIA"},
    {"sym": "AAPL", "market": "us", "kind": "stock", "zh": "蘋果 Apple", "en": "Apple"},
    {"sym": "MSFT", "market": "us", "kind": "stock", "zh": "微軟 Microsoft", "en": "Microsoft"},
    {"sym": "GOOGL", "market": "us", "kind": "stock", "zh": "Alphabet (Google)", "en": "Alphabet"},
    {"sym": "AMZN", "market": "us", "kind": "stock", "zh": "亞馬遜 Amazon", "en": "Amazon"},
    {"sym": "TSLA", "market": "us", "kind": "stock", "zh": "特斯拉 Tesla", "en": "Tesla"},
    {"sym": "META", "market": "us", "kind": "stock", "zh": "Meta Platforms", "en": "Meta"},
    {"sym": "000001.SS", "market": "cn", "kind": "index", "zh": "上證綜合指數", "en": "Shanghai Comp"},
    {"sym": "399001.SZ", "market": "cn", "kind": "index", "zh": "深證成份指數", "en": "Shenzhen Comp"},
    {"sym": "000300.SS", "market": "cn", "kind": "index", "zh": "滬深 300", "en": "CSI 300"},
    {"sym": "399006.SZ", "market": "cn", "kind": "index", "zh": "創業板指", "en": "ChiNext"},
    {"sym": "600519.SS", "market": "cn", "kind": "stock", "zh": "貴州茅台", "en": "Kweichow Moutai"},
    {"sym": "300750.SZ", "market": "cn", "kind": "stock", "zh": "寧德時代", "en": "CATL"},
    {"sym": "600036.SS", "market": "cn", "kind": "stock", "zh": "招商銀行", "en": "CMB"},
    {"sym": "601318.SS", "market": "cn", "kind": "stock", "zh": "中國平安", "en": "Ping An"},
    {"sym": "HKD=X", "market": "macro", "kind": "fx", "zh": "美元兌港元", "en": "USD/HKD"},
    {"sym": "CNH=X", "market": "macro", "kind": "fx", "zh": "美元兌離岸人民幣", "en": "USD/CNH"},
    {"sym": "GC=F", "market": "macro", "kind": "commodity", "zh": "黃金期貨 (盎司)", "en": "Gold Futures"},
    {"sym": "BZ=F", "market": "macro", "kind": "commodity", "zh": "布蘭特原油", "en": "Brent Crude"},
]


def fetch_one(item):
    import time
    for host in ("query1.finance.yahoo.com", "query2.finance.yahoo.com"):
        url = f"https://{host}/v8/finance/chart/{urllib.parse.quote(item['sym'])}?interval=1d&range=5d"
        try:
            time.sleep(0.15)
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=8) as r:
                d = json.loads(r.read().decode("utf-8", errors="ignore"))
            res = d["chart"]["result"][0]
            meta = res.get("meta") or {}
            closes = [v for v in (res.get("indicators", {}).get("quote", [{}])[0].get("close") or []) if isinstance(v, (int, float))]
            price = meta.get("regularMarketPrice") if isinstance(meta.get("regularMarketPrice"), (int, float)) else (closes[-1] if closes else None)
            if price is None:
                continue
            prev = meta.get("previousClose") or (closes[-2] if len(closes) >= 2 else None) or meta.get("chartPreviousClose") or price
            chg = round(price - prev, 4)
            chg_pct = round(((price - prev) / prev) * 100, 2) if prev else 0.0
            return {
                **item,
                "price": round(price, 2 if price > 100 else 3),
                "prev": round(prev, 2 if prev > 100 else 3),
                "change": chg,
                "changePct": chg_pct,
                "currency": meta.get("currency", ""),
                "hi52": meta.get("fiftyTwoWeekHigh"),
                "lo52": meta.get("fiftyTwoWeekLow"),
                "spark": [round(v, 2) for v in closes[-5:]],
            }
        except Exception:
            continue
    return None


def main():
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        quotes = [q for q in ex.map(fetch_one, SYMBOLS) if q]
    payload = {
        "updatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "count": len(quotes),
        "quotes": quotes,
    }
    OUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Saved hk-market-live.json: {len(quotes)}/{len(SYMBOLS)} quotes")


if __name__ == "__main__":
    main()
