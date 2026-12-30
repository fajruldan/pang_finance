#!/usr/bin/env bash
# Menyiapkan folder ios/ dan android/ lalu memasang izin dan pengaturan x-dape. Jalankan sekali sebelum membangun: bash siapkan.sh
set -euo pipefail
cd "$(dirname "$0")"
flutter create --org id.xdape --project-name xdape --platforms ios,android . >/dev/null
rm -f test/widget_test.dart
python3 - <<'P'
import plistlib, re
p='ios/Runner/Info.plist'; d=plistlib.load(open(p,'rb'))
d.update(CFBundleDisplayName='x-dape', CFBundleName='x-dape', CFBundleLocalizations=['id','en'], CFBundleDevelopmentRegion='id', UIFileSharingEnabled=True, LSSupportsOpeningDocumentsInPlace=True, ITSAppUsesNonExemptEncryption=False,
  NSCameraUsageDescription='Kamera dipakai untuk memotret struk dan foto profil.', NSPhotoLibraryUsageDescription='Galeri dipakai untuk memilih gambar struk dan foto profil.', NSMotionUsageDescription='Sensor gerak dipakai supaya air di Beranda ikut miring.',
  UISupportedInterfaceOrientations=['UIInterfaceOrientationPortrait'])
plistlib.dump(d,open(p,'wb'))
p='ios/Runner.xcodeproj/project.pbxproj'; s=open(p).read()
s=re.sub(r'PRODUCT_BUNDLE_IDENTIFIER = id\.xdape\.xdape\b','PRODUCT_BUNDLE_IDENTIFIER = id.xdape.app',s); open(p,'w').write(s)

p='android/app/src/main/AndroidManifest.xml'; s=open(p).read()
if 'POST_NOTIFICATIONS' not in s:
    izin=''.join('    <uses-permission android:name="android.permission.%s"/>\n'%x for x in ('INTERNET','POST_NOTIFICATIONS','RECEIVE_BOOT_COMPLETED'))
    # izin bawaan komponen yang tidak dipakai: laporan dibuka dari folder aplikasi sendiri, foto lewat pemilih foto sistem
    izin+=''.join('    <uses-permission android:name="android.permission.%s" tools:node="remove"/>\n'%x for x in ('READ_EXTERNAL_STORAGE','READ_MEDIA_IMAGES','READ_MEDIA_VIDEO','READ_MEDIA_AUDIO'))
    s=s.replace('<manifest ','<manifest xmlns:tools="http://schemas.android.com/tools" ',1)
    s=s.replace('    <application',izin+'    <application',1).replace('android:label="xdape"','android:label="x-dape Flutter" android:allowBackup="false"')
    r='''        <receiver android:exported="false" android:name="com.dexterous.flutterlocalnotifications.ScheduledNotificationReceiver"/>
        <receiver android:exported="false" android:name="com.dexterous.flutterlocalnotifications.ScheduledNotificationBootReceiver">
            <intent-filter><action android:name="android.intent.action.BOOT_COMPLETED"/><action android:name="android.intent.action.MY_PACKAGE_REPLACED"/></intent-filter>
        </receiver>
'''
    s=s.replace('    </application>',r+'    </application>',1)
    s=s.replace('<queries>','<queries>\n        <intent><action android:name="android.intent.action.VIEW"/><data android:scheme="https"/></intent>',1)
    open(p,'w').write(s)
p='android/app/build.gradle.kts'; s=open(p).read()
if 'coreLibraryDesugaring' not in s:
    s=s.replace('compileOptions {','compileOptions {\n        isCoreLibraryDesugaringEnabled = true',1)
    s+='\ndependencies {\n    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")\n}\n'
    # kunci yang sama dengan APK biasa, hanya ada di GitHub; tanpa itu dipakai kunci percobaan
    s=s.replace('    buildTypes {','''    signingConfigs {
        create("rilis") {
            val p12 = System.getenv("XDAPE_P12")
            if (p12 != null) { storeFile = file(p12); storeType = "PKCS12"; storePassword = System.getenv("XDAPE_PASS"); keyAlias = "xdape"; keyPassword = System.getenv("XDAPE_PASS") }
        }
    }

    buildTypes {''',1).replace('signingConfig = signingConfigs.getByName("debug")','signingConfig = signingConfigs.getByName(if (System.getenv("XDAPE_P12") != null) "rilis" else "debug")')
    open(p,'w').write(s)
p='android/build.gradle.kts'; s=open(p).read()
if 'lintVital' not in s:   # pemeriksa lint bawaan Google macet pada image_picker; kode sudah diperiksa flutter analyze
    open(p,'w').write(s+'\nsubprojects { tasks.configureEach { if (name.startsWith("lintVital")) enabled = false } }\n')
P
mkdir -p android/app/src/main/res/drawable-xxxhdpi && cp assets/img/ic_note.png android/app/src/main/res/drawable-xxxhdpi/ic_note.png
mkdir -p android/app/src/main/res/raw && printf '<?xml version="1.0" encoding="utf-8"?>\n<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@drawable/ic_note"/>\n' > android/app/src/main/res/raw/keep.xml
flutter pub get
dart run flutter_launcher_icons
