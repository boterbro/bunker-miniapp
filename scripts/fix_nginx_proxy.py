#!/usr/bin/env python3
"""В блоке 443 Certbot удаляет все location / и вставляет один с proxy_pass на 127.0.0.1:80. Запуск: sudo python3 fix_nginx_proxy.py"""
path = "/etc/nginx/sites-available/default"
proxy_block = """    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_pass_request_headers on;
    }
"""

with open(path) as f:
    lines = f.readlines()

# Найти строку ssl_dhparam (после неё вставим блок)
insert_after = None
for i, line in enumerate(lines):
    if "ssl_dhparam" in line and "Certbot" in line:
        insert_after = i
        break
if insert_after is None:
    print("ssl_dhparam block not found")
    exit(1)

# Найти блок server, в котором есть listen 443
line_443 = None
for i, line in enumerate(lines):
    if "listen 443 ssl" in line and "Certbot" in line:
        line_443 = i
        break
if line_443 is None:
    print("listen 443 block not found")
    exit(1)
# Назад до server {
start_443 = line_443
while start_443 >= 0 and "server {" not in lines[start_443]:
    start_443 -= 1
if start_443 < 0:
    print("server block not found")
    exit(1)
# Вперёд до парной }
depth = 0
end_443 = start_443
for i in range(start_443, len(lines)):
    depth += lines[i].count("{") - lines[i].count("}")
    if depth == 0:
        end_443 = i
        break

# Удалить все location / внутри этого блока (собираем индексы на удаление)
to_drop = set()
i = start_443
while i <= end_443:
    if "location /" in lines[i] and "{" in lines[i]:
        to_drop.add(i)
        brace = 1
        j = i + 1
        while j <= end_443 and brace > 0:
            brace += lines[j].count("{") - lines[j].count("}")
            to_drop.add(j)
            j += 1
        i = j
        continue
    i += 1

# Новая версия файла: убрать удалённые строки и вставить proxy после ssl_dhparam
new_lines = []
inserted = False
for i, line in enumerate(lines):
    if i in to_drop:
        continue
    new_lines.append(line)
    if i == insert_after and not inserted:
        new_lines.append(proxy_block)
        inserted = True

with open(path, "w") as f:
    f.writelines(new_lines)
print("Done. Run: nginx -t && systemctl reload nginx")
