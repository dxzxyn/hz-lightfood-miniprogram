import json
from urllib import request, error

base = 'http://localhost:3001'
user_id = 'reward-test'
restaurant_id = 'hz-001'

def req(method, path, data=None, params=None):
    url = base + path
    if params:
        query = '&'.join(f'{k}={v}' for k, v in params.items())
        url += '?' + query
    headers = {'Content-Type': 'application/json'}
    body = json.dumps(data, ensure_ascii=False).encode('utf-8') if data else None
    req_obj = request.Request(url, data=body, headers=headers, method=method)
    try:
        with request.urlopen(req_obj, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode('utf-8'))
    except error.HTTPError as e:
        return e.code, json.loads(e.read().decode('utf-8'))

# 创建食记
status, data = req('POST', '/api/food-logs', {
    'userId': user_id,
    'restaurantId': restaurant_id,
    'diary': '测试积分奖励',
    'rating': 'worth_trying'
})
print('create food log:', status)
print(json.dumps(data, ensure_ascii=False, indent=2))
food_log_id = data.get('foodLog', {}).get('id')

# 收藏
status, data = req('POST', '/api/favorites', {
    'userId': user_id,
    'restaurantId': restaurant_id,
    'type': 'want'
})
print('add favorite:', status)
print(json.dumps(data, ensure_ascii=False, indent=2))

# 查询积分
status, data = req('GET', '/api/users/me/points', params={'userId': user_id, 'pageSize': '20'})
print('points:', status)
print(json.dumps(data, ensure_ascii=False, indent=2))

# 查询成就
status, data = req('GET', f'/api/users/{user_id}/achievements')
print('achievements:', status)
print(json.dumps(data, ensure_ascii=False, indent=2))

# 删除测试食记
if food_log_id:
    req('DELETE', f'/api/food-logs/{food_log_id}', params={'userId': user_id})
    print('cleaned up test food log')
