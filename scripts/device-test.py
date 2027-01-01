"""Drives the release APK on an emulator and checks what is really on its disk."""
import os, re, subprocess, sys, time
import xml.etree.ElementTree as ET

APK, OLD_DB = sys.argv[1:3]
APP = 'io.github.sreeshantht.niko'
PASSWORD = 'coconut-lamp-river'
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
    # Android may show dialog buttons in capitals.
    return text.lower() in [f.lower() for f in found] if exact else any(text in f for f in found)


def wait(text, seconds=40, exact=False):
    end = time.time() + seconds
    while time.time() < end:
        hits = [n for n in nodes() if says(n, text, exact)]
        if hits:
            return hits
        time.sleep(1)
    raise AssertionError(f'"{text}" did not appear. On screen: {[words(n) for n in nodes() if words(n)][:40]}')


def tap(text, exact=False, kind=''):
    hits = [n for n in wait(text, exact=exact) if says(n, text, exact) and kind in n.get('class')]
    assert hits, f'nothing to tap for "{text}"'
    x1, y1, x2, y2 = map(int, re.findall(r'\d+', hits[-1].get('bounds')))
    adb('shell', 'input', 'tap', str((x1 + x2) // 2), str((y1 + y2) // 2))
    time.sleep(1.2)


def shot(name):
    open(f'screens/{name}.png', 'wb').write(adb('exec-out', 'screencap', '-p', binary=True))


def launch():
    # Not -W: it can wait for ever on a loaded emulator. What is on screen decides instead.
    adb('shell', 'am', 'start', '-n', f'{APP}/.MainActivity')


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
    for _ in range(10):
        adb('shell', 'am', 'force-stop', APP)
        launch(); wait('₹76,542', 60)
    notes.append('opens again after 11 restarts')

    tap('Add an entry', exact=True); wait('Add entry')
    adb('shell', 'input', 'text', '42')
    tap('Groceries', exact=True); tap('Save', exact=True); wait('₹76,500')
    notes.append('an entry saves')

    tap('Settings', exact=True); tap('Back up', exact=True); wait('Password again')
    tap('Password', exact=True, kind='EditText'); adb('shell', 'input', 'text', PASSWORD)
    tap('Password again', exact=True, kind='EditText'); adb('shell', 'input', 'text', PASSWORD)
    shot('3-backup'); began = time.time(); tap('Back up', exact=True)
    name = ''
    while time.time() - began < 60 and not name.endswith('.niko'):
        name = adb('shell', f'ls {DATA}/cache/exports', check=False).strip()
    assert name.endswith('.niko'), f'no backup file: {name!r}'
    time.sleep(2); shot('4-share')
    subprocess.run(['adb', 'pull', f'{DATA}/cache/exports/{name}', 'made.niko'], check=True, capture_output=True)
    made = open('made.niko', 'rb').read()
    assert len(made) > 4096 and not made.startswith(b'SQLite') and b'Old savings' not in made, 'the backup is not encrypted'
    assert not [f for f in files() if f.startswith('backup-work')], f'a working copy was left behind: {files()}'
    notes.append(f'encrypted backup ready within {time.time() - began:.0f} s')

    # Restore it the way a person would, through the system file picker.
    adb('shell', 'input', 'keyevent', 'BACK'); time.sleep(2)
    adb('push', 'made.niko', '/sdcard/Download/made.niko')
    adb('shell', 'content', 'call', '--uri', 'content://media', '--method', 'scan_volume', '--arg', 'external_primary', check=False)
    adb('shell', 'am', 'force-stop', APP); launch(); wait('₹76,500', 60)
    tap('Add an entry', exact=True); wait('Add entry'); adb('shell', 'input', 'text', '500')
    tap('Groceries', exact=True); tap('Save', exact=True); wait('₹76,000')
    tap('Settings', exact=True); tap('Restore a backup', exact=True); tap('Choose backup file', exact=True)
    time.sleep(3)
    if not [n for n in nodes() if says(n, 'made.niko')]:
        tap('Show roots', exact=True); tap('Downloads', exact=True)
    shot('5-picker'); tap('made.niko', exact=True); wait('Backup password')
    tap('Backup password', exact=True, kind='EditText'); adb('shell', 'input', 'text', 'not-the-password')
    tap('Restore', exact=True); wait('Wrong password'); tap('OK')
    tap('Backup password', exact=True, kind='EditText')
    adb('shell', 'input', 'keyevent', 'MOVE_END')
    adb('shell', 'input', 'keyevent', *['DEL'] * 20)
    adb('shell', 'input', 'text', PASSWORD); tap('Restore', exact=True)
    wait('Replace everything'); shot('6-restore'); tap('REPLACE', exact=True); wait('Backup restored')
    adb('shell', 'am', 'force-stop', APP); launch(); wait('₹76,500', 60)
    notes.append('wrong password refused, right password restores the data')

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
        log = [l for l in adb('logcat', '-d', '*:E').splitlines() if re.search('ReactNative|AndroidRuntime|expo|niko|ANR', l) and 'jdwp' not in l and 'FrameTracker' not in l][-12:]
    except Exception:
        log = []
    print('::error title=Device test::' + f'{e} | passed so far: {notes} | {log}'.replace('\n', ' ')[:3500])
    sys.exit(1)
