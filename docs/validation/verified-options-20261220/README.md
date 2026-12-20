# 발표 전 공식 상품 옵션 재확인 — 2026-12-20

기준 커밋은 `e3dfe09e0b28760ca2ea8e4b482fbc656385755f`이다. 상품 관측을 2026-12-20 18:55:02 KST에 완료했고, 두 기존 XL 사진과 새 관측의 연결을 18:55:27 KST에 검토했다. 세 상품만 실제로 재확인했으며 다른 22개 상품의 확인 시각과 내용은 바꾸지 않았다.

## 실제 확인 결과

| 공식 상품 | 확인 방법 | 관측 결과 |
|---|---|---|
| [Wikimedia 검정 XL](https://store.wikimedia.org/products/black-wikipedia-globe-t-shirt-with-wikipedia-written-in-multiple-languages?variant=330289201) | 공식 페이지의 WebMCP `get_product`, `Size=X-Large` | 옵션 `330289201`, SKU `76647-21-XL`, USD 26.00, 판매 가능, 면 100% |
| [Wikimedia 파랑 XL](https://store.wikimedia.org/products/royal-wikipedia-globe-t-shirt-with-wikipedia-written-in-multiple-languages?variant=217722766) | 같은 공식 도구에 Royal 상품과 `Size=X-Large` 지정 | 옵션 `217722766`, SKU `76647-30-XL`, USD 26.00, 판매 가능, 면 100% |
| [29CM 베이지 티셔츠](https://www.29cm.co.kr/products/3239399) | 실제 페이지의 `SIZE` 메뉴를 열고 M 선택 | S `[품절]` 비활성, M 선택 가능. M 단품 및 총 상품 금액 46,800원 |

29CM 페이지 상단은 42,120원을 표시하지만 M을 선택하면 단품·총액이 46,800원으로 표시된다. 따라서 기본 관측 가격은 46,800원을 유지하고 할인 안내만 갱신했다. 할인 적용 조건이나 주문·결제 금액은 확인하지 않았다. S/M 옵션 ID는 오늘 화면에 나타나지 않아 12월 10일 근거의 ID를 새로 조회했다고 주장하지 않는다. 구매 링크에서 M을 직접 선택해야 한다.

Wikimedia 상품 도구는 USD 센트를 반환한다. 같은 브라우저 화면의 원화 환산 표시를 USD 단가와 혼합하지 않았다. 배송비·관부가세·최종 결제 통화는 판매처에서 확인해야 한다. 기존 2019년 사이즈표 참고값은 그대로이며 새 실측을 했다는 뜻은 아니다.

## 사진과 이용 근거

[검정 Commons 원본 설명](https://commons.wikimedia.org/wiki/File:GlobeTeeBlack.jpg)과 [Royal Commons 원본 설명](https://commons.wikimedia.org/wiki/File:GlobeTeeRoyal.jpg)에서 기존 저작자, CC BY-SA 3.0, 원본 크기를 재확인했다. 검정은 2013년 402×388, Royal은 2012년 366×402의 역사적 사진이다. 촬영된 옷의 사이즈와 현재 생산분의 실제 핏은 확정할 수 없다.

기존 원본 파일과 해시는 그대로다. 사진 행 9개는 독립된 원본 2개를 옵션별로 연결한 수치이다. 갱신한 두 XL 사진 행은 새 상품 확인 시각에 맞춰 연결하되, 기존 검토 기한인 2027-01-02를 연장하지 않았다. Royal의 수동 윤곽 선택도 유지한다. 29CM 사진 허가나 피팅 기능을 새로 활성화하지 않았다.

## 최신성 및 검증

현재 가격·재고를 확정하는 기존 24시간 제한은 그대로 적용된다. 이 관측의 최신성은 2026-12-21 18:55:02 KST까지이며, 그 이후에는 최신 가격·재고를 보장하지 않는다. 재확인 없이 날짜만 앞으로 옮기면 안 된다. 사진 표시 검토 기한과 가격·재고 최신성은 서로 다른 조건이다.

- 상품·사진·반입·포장·피팅 관련 기존 테스트: **61개 통과, 실패 0개**.
- `node scripts/build-site.cjs`: 정적 파일 153개 생성 성공.
- `node scripts/check-public-artifacts.cjs`: 154개 파일 검사 통과.
- 공개 상품은 25개 유지, 다른 22개 상품의 데이터와 형식은 그대로 유지.
- 상품 원본 이미지와 검증기·신선도 제한·CSP·결제 설정은 변경하지 않음.

이 자료 갱신만으로 실제 사진 분석이나 생성형 피팅의 완성을 주장하지 않는다. 정식 A1 사이트 통합·배포 검증은 상위 작업에서 수행한다. 상세 근거는 [evidence.json](evidence.json)에 기록했다.
