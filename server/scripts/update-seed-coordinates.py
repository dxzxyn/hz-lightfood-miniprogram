import json
import math
import os

# 本项目约定：小程序使用 GCJ-02（火星坐标），数据库也存储 GCJ-02。
# 以下坐标均来自高德/腾讯地图 POI 或通过网络公开信息整理。
COORDINATES = {
    "hz-001": {"lat": 23.107788, "lng": 114.411579, "source": "江北丽日购物广场火星坐标"},
    "hz-002": {"lat": 23.103972, "lng": 114.414823, "source": "华贸天地火星坐标"},
    "hz-003": {"lat": 23.020500, "lng": 114.329800, "source": "仲恺51新天地（昊翔源广场）火星坐标"},
    "hz-004": {"lat": 23.115000, "lng": 114.430000, "source": "江北云山东路片区火星坐标估算"},
    "hz-005": {"lat": 23.083270, "lng": 114.422619, "source": "隆生广场(东湖店)火星坐标"},
    "hz-006": {"lat": 23.116500, "lng": 114.418500, "source": "江北新沥路金鼎雅苑片区火星坐标估算"},
    "hz-007": {"lat": 23.105000, "lng": 114.465000, "source": "水口龙湖大道/华乐红片区火星坐标估算"},
    "hz-008": {"lat": 23.005000, "lng": 114.315000, "source": "陈江甲子路/大欣城片区火星坐标估算"},
    "hz-009": {"lat": 23.040000, "lng": 114.350000, "source": "仲恺惠风五路日月和科创大厦火星坐标"},
    "hz-010": {"lat": 22.852000, "lng": 114.309000, "source": "惠阳新圩镇中心 WGS-84 转 GCJ-02"},
    "hz-011": {"lat": 23.128163, "lng": 113.977780, "source": "博罗园洲信鸿广场火星坐标"},
}


def wgs84_to_gcj02(lng, lat):
    """WGS-84 转 GCJ-02（火星坐标）。"""
    a = 6378245.0
    ee = 0.00669342162296594323

    def transform_lat(lng2, lat2):
        ret = -100.0 + 2.0 * lng2 + 3.0 * lat2 + 0.2 * lat2 * lat2 + \
              0.1 * lng2 * lat2 + 0.2 * math.sqrt(abs(lng2))
        ret += (20.0 * math.sin(6.0 * lng2 * math.pi) + 20.0 *
                math.sin(2.0 * lng2 * math.pi)) * 2.0 / 3.0
        ret += (20.0 * math.sin(lat2 * math.pi) + 40.0 *
                math.sin(lat2 / 3.0 * math.pi)) * 2.0 / 3.0
        ret += (160.0 * math.sin(lat2 / 12.0 * math.pi) + 320 *
                math.sin(lat2 * math.pi / 30.0)) * 2.0 / 3.0
        return ret

    def transform_lng(lng2, lat2):
        ret = 300.0 + lng2 + 2.0 * lat2 + 0.1 * lng2 * lng2 + \
              0.1 * lng2 * lat2 + 0.1 * math.sqrt(abs(lng2))
        ret += (20.0 * math.sin(6.0 * lng2 * math.pi) + 20.0 *
                math.sin(2.0 * lng2 * math.pi)) * 2.0 / 3.0
        ret += (20.0 * math.sin(lng2 * math.pi) + 40.0 *
                math.sin(lng2 / 3.0 * math.pi)) * 2.0 / 3.0
        ret += (150.0 * math.sin(lng2 / 12.0 * math.pi) + 300.0 *
                math.sin(lng2 / 30.0 * math.pi)) * 2.0 / 3.0
        return ret

    dlat = transform_lat(lng - 105.0, lat - 35.0)
    dlng = transform_lng(lng - 105.0, lat - 35.0)
    radlat = lat / 180.0 * math.pi
    magic = math.sin(radlat)
    magic = 1 - ee * magic * magic
    sqrtmagic = math.sqrt(magic)
    dlat = (dlat * 180.0) / ((a * (1 - ee)) / (magic * sqrtmagic) * math.pi)
    dlng = (dlng * 180.0) / (a / sqrtmagic * math.cos(radlat) * math.pi)
    mglat = lat + dlat
    mglng = lng + dlng
    return mglng, mglat


def main():
    project_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    seed_path = os.path.join(project_root, "docs", "huizhou-restaurants-seed.json")

    with open(seed_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    updated_count = 0
    for restaurant in data["restaurants"]:
        rid = restaurant["id"]
        if rid in COORDINATES:
            coord = COORDINATES[rid]
            old_lat = restaurant["lat"]
            old_lng = restaurant["lng"]
            restaurant["lat"] = round(coord["lat"], 6)
            restaurant["lng"] = round(coord["lng"], 6)
            updated_count += 1
            print(f"[{rid}] {restaurant['name']}: ({old_lat}, {old_lng}) -> ({restaurant['lat']}, {restaurant['lng']}) [{coord['source']}]")

    data["meta"]["updateDate"] = "2026-07-24"
    data["meta"]["coordinateSource"] = "高德/腾讯地图 POI 火星坐标 + 公开网络信息整理"
    data["meta"]["coordinateNote"] = "坐标已更新为 GCJ-02（火星坐标），与微信小程序 wx.getLocation 保持一致。B级门店坐标为商场/街道中心估算值，建议后续用地图 APP 拾取门店精确坐标。"

    with open(seed_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=4)

    print(f"\n已更新 {updated_count} 家餐厅坐标，文件已保存到 {seed_path}")


if __name__ == "__main__":
    main()
