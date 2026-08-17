import subprocess, json, urllib.request, urllib.error
cred = subprocess.run(["git","credential","fill"], input="protocol=https\nhost=github.com\n\n", text=True, capture_output=True)
fields = dict(line.split("=",1) for line in cred.stdout.strip().splitlines() if "=" in line)
token = fields.get("password")
if not token:
    raise SystemExit("No GitHub token found")
url = "https://api.github.com/repos/Cupid-AI-Pro/Cupid-tinder/pulls"
data = {
    "title": "feat: add admin 2fa and harden auth flows",
    "head": "security-hardening-2fa",
    "base": "main",
    "body": "This PR adds admin 2FA endpoints, setup/verify UI, middleware enforcement, and hardens agent auth flows. Build passes."
}
req = urllib.request.Request(url, data=json.dumps(data).encode('utf-8'), method='POST')
req.add_header('Authorization', f'token {token}')
req.add_header('Accept', 'application/vnd.github+json')
req.add_header('User-Agent', 'github-copilot')
try:
    with urllib.request.urlopen(req) as resp:
        print(resp.read().decode('utf-8'))
except urllib.error.HTTPError as e:
    print('HTTP', e.code)
    print(e.read().decode('utf-8'))
