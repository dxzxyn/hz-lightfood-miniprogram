import json

seed_path = r'd:\Trae CN\trdir\docs\huizhou-restaurants-seed.json'

with open(seed_path, 'r', encoding='utf-8') as f:
    data = json.load(f)

for r in data.get('restaurants', []):
    # 使用 picsum 确定性图片，比例 4:3，与分享卡片 5:4 接近
    r['cover'] = f"https://picsum.photos/seed/{r['id']}/400/300"

with open(seed_path, 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False, indent=4)

print('已为', len(data.get('restaurants', [])), '家餐厅补充 cover')
