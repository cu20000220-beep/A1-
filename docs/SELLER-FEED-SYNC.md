# 승인받은 판매처의 HTTPS 자료 가져오기

판매자가 제공한 HTTPS JSON 또는 CSV를 비공개 상품 후보로 정리하려면 `scripts/sync-seller-feed.cjs`를 사용합니다. 기존 `prepare-source-products.cjs`는 이미 받은 로컬 자료에 계속 사용할 수 있습니다. 수집에는 운영자의 상시 정책과 판매처가 해당 주소의 자료 접근 및 비공개 저장을 허용했다는 별도 근거가 필요합니다. 판매처가 표시나 피팅도 허용했다면 범위와 기한을 기존 카탈로그 승인 파일에서 각각 검증합니다.

## 설정

비공개 연결 파일에 아래 필드를 지정합니다. 실제 값은 공급자가 제공한 자료와 허가 기록에서 가져옵니다. [기존 매핑 규칙](SOURCE-ADAPTERS.md) · [판매자 상품 이용 범위](SELLER-PRODUCT-PERMISSION.md)

| 필드 | 값 |
| --- | --- |
| `version` | `1` |
| `format` | 판매자가 제공한 `mapped-json`, 표준 열을 쓰는 `canonical-csv`, 또는 `woo-store-api` |
| `endpoint` | 접근이 승인된 정확한 HTTPS 자료 주소 |
| `collectionGrant` | 정확한 같은 `endpoint`, 확인한 `accessApproved`와 `storageApproved`, 출처를 남긴 `evidenceRef`, 판매처 `validUntil` 및 `revokedAt` |
| `adapter` | 기존 어댑터의 `kind`, `approvalId`, `sourceUrl`, `mapping`, `defaults` |
| `pagination` | 페이지 수를 제공하는 JSON인 경우 `countHeader`에 `x-wp-totalpages` 또는 `x-total-pages`, `maxPages`에 1~25. 판매처가 전체 행 수를 제공하면 `totalHeader`에 `x-wp-total` 또는 `x-total-count`를 지정 |

판매처 이용 조건에 종료 시점이 없으면 `validUntil`에 `null`을 사용합니다. 유효한 토큰·비밀번호가 필요한 주소는 이 읽기 전용 CLI의 지원 범위 밖입니다. 키나 서명이 들어간 링크를 설정에 넣지 않습니다. 상품 또는 옵션 ID는 공급자가 제공한 고유 값으로 매핑합니다. 가격·소재·사이즈·갱신 시각에서 자료가 없는 값을 임의로 채우지 않습니다.

JSON은 `items` 또는 `products` 배열과 직접 배열을 처리합니다. 페이지를 쓰는 JSON은 승인된 같은 주소에 `page=1`, `page=2`를 붙이고, 응답의 페이지 수만 참조합니다. 공급자가 준 다음 페이지 주소나 리다이렉트는 사용하지 않습니다. 전체 행 수 헤더를 지정하면 매 페이지의 값과 최종 후보 수 + 제외 행 수의 일치를 확인하고 반복 후보 ID를 거부합니다. 헤더가 없거나 값이 달라지거나 행이 누락되면 전체 수집을 중지합니다. `listingCountMatched`는 판매처가 선언한 행 수와 일치했다는 뜻이지 상품 전체의 권한·최신성이나 동시 갱신 중 스냅숏 일관성을 보장하지 않습니다. 전체 행 수 헤더를 지정하지 않으면 `reportedTotal`은 `null`, `listingCountMatched`는 `false`입니다. CSV는 후보 정규화에서 쓰는 표준 헤더를 그대로 사용합니다.

WooCommerce Store API 모드는 `/wp-json/wc/store/v1/products`에 연결하며, 페이지 확인에는 `x-wp-totalpages`를 사용합니다. `id`, `price`, `currency`의 매핑은 각각 `verifiedListingId`, `verifiedPrice`, `verifiedCurrency`입니다. `verifiedProductId`를 공급 상품 ID에 지정할 수 있습니다. 단일 판매 옵션인 `simple` 상품에서만 판매처가 표시한 통화와 소수 자릿수를 검증해 환산합니다. 상품군의 대표 이미지·가격·링크를 특정 옵션으로 결합하는 것을 막기 위해 `variable` 등의 행은 후보에서 제외하고 수를 보고합니다. 공급자가 개별 옵션과 정확히 연결한 데이터를 제공하면 `mapped-json` 또는 `canonical-csv`를 이용할 수 있습니다. Shopify는 판매자가 제공한 JSON/CSV를 사용할 수 있으며 Storefront 인증 전송은 별도입니다. [WooCommerce Store API 상품 문서](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products/) · [Shopify Storefront 상품 문서](https://shopify.dev/docs/api/storefront/latest/queries/products)

## 실행과 검토

```bash
node scripts/sync-seller-feed.cjs \
  --config /workspace/private/reviewed-feed.json \
  --output /workspace/private/retrieved-candidates.json
```

결과 파일은 저장소 밖에 새로 생성되며 권한은 `0600`입니다. 페이지 한 건은 1 MiB, 수집 전체는 4 MiB와 100개 후보를 상한으로 합니다. 요청 시간은 최대 10초, 수집 시간은 최대 60초입니다. 일시적인 502·503·504는 `Retry-After`가 없을 때 한 번 더 확인합니다. 접근 거절, 삭제, 요청 제한과 응답 구조 오류는 중단합니다. 전체 행 수 헤더를 지정하지 않은 경우 같은 ID의 행이 같은 사실을 담고 있으면 한 건으로 유지하며, 서로 다른 옵션이나 가격을 진술하면 전체 수집을 중지합니다.

공급자가 상품을 제거한 경우 다음 전체 수집 결과에서도 빠집니다. 실패한 수집은 이전 파일에 손대지 않습니다. 결과 요약은 수집 시작 시각, 응답 페이지별 SHA-256, 후보 파일 SHA-256과 수만 제공하며 상품 정보와 연결 설정을 출력하지 않습니다. 수집 시작 시각은 상품 확인 시각을 덮어쓰지 않습니다.

현재 자료를 공개하기 전에 후보의 상품·옵션·이미지·판매처 상세 링크와 권리 범위를 검토합니다. 후보의 `permissionChecked` 기본값은 `false`입니다. 표시·저장 승인 및 해시를 독립적으로 검증할 때만 기존 어댑터 설정의 검토 표시를 쓰고, `import-product-catalog.cjs --inspect`로 정규화 상품 해시를 확인합니다. 입력 및 정규화 해시를 기존 승인 기록에 남긴 뒤 공개 스냅숏을 생성합니다. 실행은 비공개 후보 파일까지만 진행합니다. [기존 가져오기와 검토 방법](SELLER-PRODUCT-PERMISSION.md)

`node --test tests/seller-feed-transport.cjs`로 비공개 응답의 페이지·삭제·권한·가격 단위·해시 검사를 재현할 수 있습니다.
