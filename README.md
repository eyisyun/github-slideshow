# 도트시티 (Dot City)

석기시대 움집에서 미래 도시까지, 시대를 넘으며 키우는 픽셀 도시 키우기 게임입니다.

## 폴더
| 폴더 | 내용 |
|---|---|
| `dotcity/index.html` | 게임 전체 (한 파일). 브라우저로 바로 열 수 있어요 |
| `dotcity-app/` | 안드로이드·iOS 앱 (Capacitor). 빌드 방법은 `ANDROID_RELEASE.md`, `IOS_RELEASE.md` |
| `dotcity-app/store/` | 스토어 스크린샷, 그래픽, 미리보기·홍보 영상 |
| `site/` | 지원 페이지와 개인정보처리방침 (GitHub Pages) |

## 앱 빌드
```
cd dotcity-app
npm run sync
```
`npx cap sync`가 아니라 꼭 `npm run sync`를 쓰세요. 게임 파일을 앱에 새로 넣는 단계가 포함돼 있어요.
