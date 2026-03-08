#!/usr/bin/env python3
"""Вставляет в Nginx (блок Certbot 443) location / с proxy_pass на 127.0.0.1:80. Запуск: sudo python3 fix_nginx_proxy.py"""
path = "/etc/nginx/sites-available/default"
block = """    location / {
        proxy_pass http://127.0.0.1:80;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
"""
with open(path) as f:
    lines = f.readlines()
for i, line in enumerate(lines):
    if "ssl_dhparam" in line and "Certbot" in line:
        if i + 1 < len(lines) and "location /" in lines[i + 1]:
            print("Already configured")
            exit(0)
        lines.insert(i + 1, block)
        break
with open(path, "w") as f:
    f.writelines(lines)
print("Done. Run: nginx -t && systemctl reload nginx")
