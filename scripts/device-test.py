"""Drives the release APK on an emulator and checks what is really on its disk."""
import os, re, subprocess, sys, time
import xml.etree.ElementTree as ET

APK, OLD_DB = sys.argv[1:3]
APP = 'io.github.sreeshantht.niko'
DATA = f'/data/data/{APP}'
os.makedirs('screens', exist_ok=True)
notes = []


def adb(*args, binary=False, check=True):
    r = subprocess.run(['adb', *args], capture_output=True, check=check, timeout=180)
    return r.stdout if binary else r.stdout.decode(errors='replace')


def nodes():
    for _ in range(4):
        adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml', check=False)
        try:
            return list(ET.fromstring(adb('shell', 'cat', '/sdcard/ui.xml', check=False)).iter('node'))
        except ET.ParseError:
            time.sleep(1)
    return []


def words(n):
    return n.get('text') or n.get('content-desc') or ''


def says(n, text, exact=False):
    found = (n.get('text', ''), n.get('content-desc', ''))
    return text in found if exact else any(text in f for f in found)


def wait(text, seconds=40):
    end = time.time() + seconds
    while time.time() < end:
        hits = [n for n in nodes() if says(n, text)]
        if hits:
            return hits
        time.sleep(1)
    raise AssertionError(f'"{text}" did not appear. On screen: {[words(n) for n in nodes() if words(n)][:40]}')


def tap(text, exact=False, kind=''):
    hits = [n for n in wait(text) if says(n, text, exact) and kind in n.get('class')]
    assert hits, f'nothing to tap for "{text}"'
    x1, y1, x2, y2 = map(int, re.findall(r'\d+', hits[-1].get('bounds')))
    adb('shell', 'input', 'tap', str((x1 + x2) // 2), str((y1 + y2) // 2))
    time.sleep(1.2)


def shot(name):
    open(f'screens/{name}.png', 'wb').write(adb('exec-out', 'screencap', '-p', binary=True))


def launch():
    adb('shell', 'am', 'start', '-W', '-n', f'{APP}/.MainActivity')


def files():
    return adb('shell', 'ls', f'{DATA}/files/SQLite', check=False).split()


def main():
    adb('root'); time.sleep(3); adb('wait-for-device')
    adb('install', APK)
    launch(); wait('Start with what you have today', 90); shot('1-first-start')
    notes.append('starts on a clean phone')

    # Upgrade: put back what version 1.0 left behind.
    adb('shell', 'pm', 'clear', APP)
    owner = adb('shell', 'stat', '-c', '%U', DATA).strip()
    adb('shell', 'mkdir', '-p', f'{DATA}/files/SQLite')
    adb('push', OLD_DB, f'{DATA}/files/SQLite/niko.db')
    adb('shell', 'chown', '-R', f'{owner}:{owner}', f'{DATA}/files')
    adb('shell', 'restorecon', '-R', DATA)
    launch(); wait('₹76,542', 60); shot('2-upgraded')
    left = files()
    assert 'niko.db' not in left, f'the unencrypted file is still there: {left}'
    head = adb('exec-out', 'cat', f'{DATA}/files/SQLite/niko-secure.db', binary=True)
    assert len(head) > 4096 and not head.startswith(b'SQLite format 3') and b'Old savings' not in head, 'the database is not encrypted'
    notes.append('1.0 data moved across, old file deleted, database unreadable on disk')

    adb('shell', 'am', 'force-stop', APP)
    launch(); wait('₹76,542', 60)
    notes.append('opens again after a restart')

    tap('Add an entry', exact=True); wait('Add entry')
    adb('shell', 'input', 'text', '42')
    tap('Groceries', exact=True); tap('Save', exact=True); wait('₹76,500')
    notes.append('an entry saves')

    # Encrypted backup, timed because key derivation is deliberately slow.
    tap('Settings', exact=True); tap('Back up', exact=True); wait('Password again')
    tap('Password', exact=True, kind='EditText'); adb('shell', 'input', 'text', 'coconut-lamp-river')
    tap('Password again', exact=True, kind='EditText'); adb('shell', 'input', 'text', 'coconut-lamp-river')
    shot('3-backup'); tap('Back up', exact=True)
    began, saved = time.time(), ''
    while time.time() - began < 150 and '"data"' not in saved:
        saved = adb('shell', f'cat {DATA}/cache/exports/*.json', check=False); time.sleep(0.5)
    assert '"encrypted":1' in saved and 'Old savings' not in saved, f'backup is not encrypted: {saved[:80]!r}'
    notes.append(f'encrypted backup written in {time.time() - began:.0f} s'); time.sleep(2); shot('4-share')

    asked = re.findall(r'^\s+(android\.permission\.\w+)', adb('shell', 'dumpsys', 'package', APP).split('requested permissions:')[1].split('install permissions:')[0], re.M)
    notes.append('permissions: ' + ', '.join(p.split('.')[-1] for p in asked))
    assert 'android.permission.INTERNET' not in asked
    crash = [l for l in adb('logcat', '-d', '-b', 'crash').splitlines() if APP in l]
    assert not crash, crash[:3]


try:
    main()
    print('::notice title=Device test::' + '; '.join(notes))
except Exception as e:
    try:
        shot('failed')
        log = [l for l in adb('logcat', '-d', '*:E').splitlines() if re.search('ReactNative|AndroidRuntime|expo|niko', l)][-12:]
    except Exception:
        log = []
    print('::error title=Device test::' + f'{e} | passed so far: {notes} | {log}'.replace('\n', ' ')[:3500])
    sys.exit(1)
