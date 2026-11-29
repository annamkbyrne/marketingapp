---
name: device-and-browser-testing
description: "Test on real iPhones and Android phones and in WebKit and Chromium. Use before releases and after changes to install, offline or layout."
user-invocable: false
metadata:
  roster-id: S26
  used-by: "mobile-pwa-expert, qa-engineer"
---
# Device and browser testing

## iPhone (Safari, current iOS)
Add to Home Screen; correct icon/name; standalone launch; safe areas; install hint shows in Safari, hidden in app; offline reading; login persists; VoiceOver pass.

## Android (Chrome)
Install button after engagement; WebAPK install; prompt shows description and screenshots; offline; TalkBack pass.

## Automation
Playwright projects for Chromium and WebKit with phone viewports (e.g. iPhone 15, Pixel 8). Install prompts can't be fully automated: test in a fresh profile manually.

Record device, OS, browser, build/deploy id and result for each run.
