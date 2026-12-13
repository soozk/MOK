# Amplitude 트래킹 플랜

이벤트 이름과 속성은 `src/lib/analytics.ts`의 `EVENT` / `EventMap`에서만 정의합니다. 이 문서는 그 정의와 실제 호출 위치(`track()`)를 기준으로 정리했습니다. 이벤트를 추가·변경하면 이 문서도 같이 고쳐 주세요.

## 원칙

**개인정보는 어떤 속성에도 넣지 않습니다.** 참석자 이름, 금액(정확한 값), 계좌번호·예금주, 영수증 항목명, 말로 설명하기 원문은 보내지 않습니다.

- 숫자는 개수·구간으로만 보냅니다. (예: 인원수, 항목 수, `total_range`)
- 문자열은 정해진 값만 보냅니다. (예: `reason`, `method`, `condition_types`)
- 클릭 자동 수집(`elementInteractions`)은 꺼 둡니다. 버튼 이름표(`aria-label`)에 참석자 이름이 들어 있기 때문입니다. 버튼 행동은 아래 직접 정의한 이벤트로만 기록합니다.
- 폼 자동 수집(`formInteractions`)도 꺼 둡니다. 참석자 이름·계좌 입력란이 있어서 입력 시작·제출 신호도 수집하지 않습니다. 자동 수집은 페이지뷰와 세션만 켭니다.
- 공유 링크(`/s/…`)의 주소에는 정산 데이터가 들어 있어서, 모든 속성에서 `/s/[id]`로 바꾸고 공유 페이지 제목도 고정 문구로 바꿉니다.
- 유입 경로(referrer)와 이전 페이지 주소 수집은 꺼 둡니다.

## 전송 조건

- 운영(production)에서만 전송합니다. 로컬에서는 콘솔에만 찍고, `NEXT_PUBLIC_AMPLITUDE_DEV=true`일 때만 전송합니다.
- 모든 이벤트에 `app_env`(production / preview / development)가 자동으로 붙습니다.

## 직접 정의한 이벤트

| 이벤트 이름 | 언제 보내나 | 프로퍼티 | 이 숫자로 판단할 것 |
| --- | --- | --- | --- |
| `sample_started` | 홈에서 "고깃집 샘플 체험" 또는 "카페 샘플 체험"을 눌렀을 때 | `sample_type`: restaurant / cafe | 영수증 없이 둘러보는 사람 비율. 샘플 → `result_viewed` 도달률로 체험이 끝까지 가는지 본다 |
| `receipt_upload_started` | 사진을 고른 직후 (인식 요청 전). "같은 사진으로 다시 시도"도 새로 센다 | `source`: camera / album<br>`receipt_round`: 1 / 2 | 촬영 vs 앨범 비율. 업로드 시작 대비 `receipt_parse_succeeded` 비율이 인식 성공률 |
| `receipt_parse_succeeded` | 영수증 인식이 성공해 항목을 받았을 때 | `receipt_round`: 1 / 2<br>`receipt_type`: restaurant / cafe / mart / other<br>`item_count`: 항목 수(2026-12-13부터 옵션 줄을 합친 뒤의 개수)<br>`merged_line_count`: 옵션 줄이라 위 메뉴에 합친 줄 수(개수만, 없으면 0)<br>`duration_ms`: 걸린 시간<br>`duration_range`: under_5s / 5_10s / 10_20s / over_20s | 인식 성공률, 평균·p90 소요시간. `receipt_type`이 cafe·mart 비중이 크면 MOK 대상이 아닌 영수증이 많이 들어온다는 뜻 |
| `receipt_parse_failed` | 영수증 인식이 실패했을 때 | `receipt_round`: 1 / 2<br>`reason`: missing_key / rate_limited / overloaded / unsupported / unreadable / too_large / refusal / timeout / busy / parse / upstream / network / unknown<br>`duration_ms`<br>`duration_range` | 실패 원인 분포. `unreadable`이 많으면 촬영 안내 개선, `rate_limited`·`overloaded`·`timeout`이 많으면 AI 용량·모델 변경 검토, `missing_key`가 보이면 서버 설정 오류 |
| `manual_entry_selected` | 인식 실패 화면에서 "직접 입력하기"를 눌렀을 때 (1차·2차 모두) | 없음 | 실패했을 때 직접 입력으로 이어지는 비율(이탈 vs 폴백). 2차 영수증 실패 때는 `second_receipt_added`(manual)도 같이 기록된다 |
| `second_receipt_added` | 2차 영수증을 추가했을 때. photo는 2차 사진 인식이 성공했을 때, manual은 직접 입력을 시작했을 때 | `method`: photo / manual | 1차·2차 정산 사용 비율, 2차를 사진으로 넣는지 직접 입력하는지 |
| `item_edited` | 항목을 처음 고쳤을 때 (항목당 한 번) | `is_sample` | 인식 결과를 그대로 쓰는지 고치는지. 수정이 많으면 인식 품질 문제 |
| `participants_added` | 참석자를 추가했을 때 (이름은 보내지 않음) | `added_count`: 이번에 추가한 수<br>`participant_count`: 추가 후 전체 인원 | 모임 규모(평균 인원), 한 번에 몇 명씩 넣는지 |
| `condition_applied` | 조건을 적용했을 때. 칩은 켤 때만(끄는 건 기록 안 함), 말로 설명하기는 해석이 반영됐을 때 | `method`: chip / menu_picker(참석자 화면의 "메뉴별 먹은 사람" 보기에서 칩으로 건 조건) / natural_language<br>`rule_count`: 이번에 적용한 규칙 수<br>`condition_types`: exclude_alcohol / exclude_food / exclude_drink / exclude_other / first_round_only / second_round_only / exempt / exclude_item<br>`is_sample`: 샘플 사용 여부 | 조건 정산이 실제로 쓰이는지(핵심 가치). 어떤 조건이 많은지, 칩 vs 말로 설명하기 비율 |
| `eating_mode_changed` | 참석자 화면에서 "사람별 조건 / 메뉴별 먹은 사람" 보기를 바꿨을 때 (이미 선택된 보기를 다시 누르면 기록 안 함) | `mode`: by_person / by_menu<br>`is_default`: 바꾼 보기가 영수증 종류의 기본값(카페는 by_menu, 그 외 by_person)인지<br>`receipt_type`: cafe / general<br>`is_sample` | 메뉴별 보기가 쓰이는지, 카페에서 기본 보기를 얼마나 바꾸는지. 항목 이름·사람 이름·선택한 인원 수는 보내지 않는다 |
| `natural_language_parse_failed` | 말로 설명하기에서 실패·이해 못 함 안내("아래 조건 버튼으로 직접 선택해 주세요")가 뜰 때마다 시도당 한 번 (원문은 보내지 않음) | `is_sample`: 샘플 사용 여부<br>`reason`: no_rules(규칙을 하나도 못 만듦) / not_understood(일부만 이해. 적용된 부분은 `condition_applied`도 기록) / round_unavailable(1차·2차 조건인데 2차 영수증이 없음) / request_failed / rate_limited / overloaded / timeout / … (인식 실패 원인과 같은 값) | 말로 설명하기 성공률(`condition_applied`의 natural_language 대비). `no_rules`·`not_understood`가 많으면 프롬프트·안내 문구 개선. `not_understood`는 참석자 이름이 목록과 달라서 못 찾은 경우가 많다 |
| `rules_preview_viewed` | 말로 설명하기를 적용한 뒤 결과 박스("이렇게 반영했어요" / "반영하지 못한 부분")가 뜰 때. 규칙이 0개여도 기록 | `understood_count`: 바로 반영한 규칙 수<br>`zero_amount_only`: 반영한 조건이 모두 0원 항목의 "안 먹음"이라 금액이 안 바뀌는지(true면 "금액이 바뀌지 않는 항목이에요" 안내가 뜸. 규칙이 0개면 false)<br>`rejected_count`: 반영하지 못한 부분 수<br>`rejected_reasons`: unsupported_amount(금액·비율 지정) / unsupported_late(늦게 옴·일찍 감) / unsupported_condition(그 밖의 미지원 조건) / person_not_found / item_not_found / item_ambiguous(말한 메뉴가 영수증의 서로 다른 메뉴 둘 이상에 걸림) / round_unavailable / no_alcohol(영수증에 술 항목이 없음) / category_not_found(영수증에 음료·음식·기타 항목이 없음) / invalid_value / not_understood (이유 종류만, 이름·원문 없음)<br>`is_sample`<br>`ai_retry_count`·`ai_model` | 0개·일부 반영 비율, 어떤 이유로 반영하지 못하는지 |
| `rules_preview_edited` | "이렇게 반영했어요" 목록에서 ×로 한 줄을 뺄 때. "콜라: 서정만 먹음"처럼 묶인 줄은 한 번에 규칙 여러 개가 빠진다 | `rule_type`: 뺀 조건 종류(`condition_types`와 같은 값, 묶음이면 묶음의 규칙 종류)<br>`removed_count`: 이번 ×로 빠진 규칙 수(개별 줄은 1, 묶음 줄은 2 이상)<br>`remaining_count`: 목록에 남은 규칙 수(줄이 아니라 규칙 기준)<br>`is_sample` | AI 해석을 사용자가 고치는 비율, 어떤 조건을 자주 고치는지 (확인 단계가 없어져 `action`·`removed_count`는 제거) |
| `rules_input_retried` | 직전 시도가 규칙 0개 또는 일부만 반영으로 끝난 뒤 사용자가 다시 "적용하기"를 눌렀을 때(문장을 고치지 않고 누른 경우도 포함, `text_changed`로 구분) | `trigger`: zero_rules(직전이 규칙 0개) / partial(직전이 일부만 반영)<br>`text_changed`: 직전 적용 때와 문장이 달라졌는지(true) 그대로 다시 눌렀는지(false). 문장 자체는 보내지 않음<br>`is_sample` | 반영 실패 뒤 다시 쓰는 비율 |
| `items_confirmed` | 항목 확인 화면에서 "다음"을 눌렀을 때(누를 때마다 한 번. 뒤로 갔다 다시 눌러도 기록) | `is_sample`<br>`item_count`: 최종 항목 수<br>`edited_count`: 인식·샘플 항목 중 고친 수(직접 추가한 항목은 제외)<br>`deleted_count`: 지운 수(삭제 후 되돌린 건 제외)<br>`added_count`: 직접 추가한 수(추가했다 지운 건 제외)<br>`has_receipt_diff`: 합계 차이 상자가 떠 있는지(있음/없음만) | 인식 결과를 얼마나 고치는지(수정·삭제·추가 분포). 이름·금액은 보내지 않는다. `item_edited`는 1차와 비교용으로 그대로 둔다 |
| `receipt_diff_shown` | 영수증 합계와 달라서 합계 차이 상자가 떴을 때(화면 진입당 차수별 한 번) | `receipt_round`: 1 / 2<br>`is_sample` | 합계가 어긋나는 영수증 비율. 차이 금액은 보내지 않는다 |
| `receipt_diff_acked` | 합계 차이 상자의 "확인했어요"를 눌렀을 때 | `receipt_round`<br>`is_sample` | `receipt_diff_shown` 대비 비율이 상자를 읽고 넘기는 정도. 같은 차이에서는 접히므로 한 상자에서 보통 한 번 |
| `result_viewed` | 결과 화면에 처음 들어왔을 때 (화면당 한 번) | `participant_count`<br>`total_range`: under_30k / 30k_50k / 50k_100k / 100k_200k / 200k_500k / over_500k<br>`is_sample` | 정산 완료까지 도달한 수(퍼널 끝). 모임 규모·금액대 분포 |
| `rounding_changed` | 결과 화면에서 끝자리 단위를 바꿨을 때 (이미 선택된 값을 다시 누르면 기록 안 함) | `unit`: 1 / 10 / 100<br>`is_sample` | 반올림 옵션이 쓰이는지, 어떤 단위를 선호하는지 |
| `share_clicked` | 결과 화면에서 공유 버튼을 눌렀을 때. `method`는 누른 시점에 공유창이 있는 환경이면 web_share, 없으면 link_copy | `method`: web_share / link_copy<br>`is_sample` | 결과 → 공유 전환율(핵심 지표). 모바일 공유 시트 vs 링크 복사 비율 |
| `share_completed` | 공유가 실제로 끝났을 때. Web Share가 성공으로 끝났거나 링크 복사가 성공했을 때만. 사용자가 공유 창을 닫아 취소했거나 복사에 실패하면 보내지 않는다 | `method`: web_share / link_copy<br>`is_sample` | 실제 공유 완료 수. `share_clicked` 대비 비율이 공유 이탈률(공유 창에서 취소). 공유 방식별 비중 |
| `image_saved` | "이미지로 저장하기"를 눌렀을 때 (이미지 생성 전) | `is_sample` | 이미지 저장 수요 |
| `image_save_completed` | 이미지 저장이 실제로 끝났을 때. 폰(터치)은 공유 창이 열려 사용자가 마쳤을 때, PC(마우스)는 내려받기를 시작했을 때. 공유 창을 닫았거나 만들기·내려받기에 실패하면 보내지 않는다(인앱 브라우저에서 이미지를 띄워 길게 눌러 저장하는 경로도 보내지 않음) | `save_route`: download(PC 내려받기, 또는 공유 실패 뒤 내려받기) / share(공유 창)<br>`is_sample` | `image_saved` 대비 완료율, 경로별(PC/폰) 저장 성공. 링크 공유의 `share_completed`와는 별개 |
| `share_link_opened` | 공유 링크 페이지를 열었을 때 (화면당 한 번) | `participant_count`<br>`is_sample` | 공유받은 사람이 실제로 여는 수. `share_clicked` 대비 열람 수가 공유 효과. 바이럴(받는 사람이 다시 시작)은 이후 `sample_started`·`receipt_upload_started`로 본다 |
| `share_page_cta_clicked` | 공유 페이지(`/s/…`) 맨 아래 "MOK으로 나도 정산하기" 버튼을 눌렀을 때 (홈으로 이동하기 직전) | `is_sample` | 공유받은 사람이 MOK을 직접 써 보려는 전환. `share_link_opened` 대비 비율이 바이럴 효과. 이후 `sample_started`·`receipt_upload_started`로 실제 사용까지 이어지는지 본다 |
| `sample_to_real_clicked` | 샘플로 만든 정산의 결과 화면에서 "내 영수증으로 해 보기"를 눌렀을 때 (이후 첫 화면으로 이동) | `sample_type`: restaurant / cafe (시작한 샘플 종류) | 샘플 → 실제 영수증 전환의 첫 단계. 이어지는 `receipt_upload_started`까지 도달하는 비율이 전환율. 실제 영수증 정산에는 이 버튼이 없어 기록되지 않는다 |
| `breakdown_opened` | 결과 화면에서 참석자 이름 카드를 눌러 계산 근거를 펼칠 때 (닫을 때는 보내지 않음. 공유 페이지에서는 보내지 않음) | `is_payer`: 총무인지<br>`has_condition`: 그 사람에게 조건이 적용돼 있는지<br>`is_sample` | 계산 근거를 실제로 열어 보는 비율(결과 화면 `result_viewed` 대비). 조건이 있는 사람(`has_condition`=true)의 근거를 더 많이 여는지 보면, 조건 정산의 결과를 검증하려는 수요를 알 수 있다 |
| `result_trust_rated` | 결과 화면의 "이 계산, 믿을 만한가요?"에 답했을 때 (화면당 한 번). "잘 모르겠어요"는 이유까지 고른 뒤에 기록 | `answer`: yes / unsure<br>`reason`(unsure일 때만): amount_off(금액이 이상해요) / condition_missing(조건이 반영 안 됐어요) / basis_not_found(정산 내역을 못 찾겠어요)<br>`is_sample` | `yes` 비율이 "믿을 만하다고 느끼는" 정도. `unsure`의 reason 분포로 개선 방향을 정한다: amount_off는 계산·반올림 설명, condition_missing은 말로 설명하기·칩 확인, basis_not_found는 근거 펼치기 발견성. 답하지 않은 사람은 기록되지 않으므로 `result_viewed` 대비 응답률도 같이 본다 |

## 사용자 속성 (UT 참여자·테스트 기기)

이벤트 속성이 아니라 **사용자 속성**이라, 한 번 설정되면 그 기기의 이후 모든 이벤트에 자동으로 따라붙습니다. 값은 기기(`localStorage`)에 저장해 두고 앱을 열 때마다 다시 보냅니다. 사람 정보가 아니라 숫자·불리언 하나씩입니다.

| 속성 | 설정 방법 | 값 | 쓰는 법 |
| --- | --- | --- | --- |
| `ut_round` | 링크에 `?ut=2`를 붙여 들어오기(1~9 한 자리) | 2 | 2차 UT 참여자만 보려면 모든 차트에 `ut_round = 2`를 건다 |
| `is_tester` | 링크에 `?tester=1`을 붙여 들어오기(`?tester=0`이면 해제) | true | 개발자 본인의 테스트 기기. 모든 차트에서 `is_tester ≠ true`로 뺀다 |

- 들어오자마자 주소에서 `ut`·`tester`만 지웁니다(다른 값은 유지). 저장된 값은 새로고침·재방문에도 유지됩니다.
- 본인 기기는 `?tester=1`로 한 번 들어가 둡니다(핸드폰, 노트북 각각). **본인 기기에서 `?ut=2`로 들어가면 안 됩니다.** 참여자로 섞입니다.
- 로컬 개발에서는 전송하지 않으므로(콘솔만) 설정만 저장됩니다. 운영·미리보기 배포는 `app_env`로도 구분됩니다.
- 속성이 붙기 전의 과거 이벤트(12/3~12/12 개발·테스트 포함)에는 `ut_round`가 없습니다. 2차 UT 차트는 `ut_round = 2`와 날짜 범위를 함께 걸어야 합니다.

## 1차 UT 데이터와 비교할 때의 한계

1차 UT 기간은 2026-12-03 ~ 12-10입니다. 아래 이벤트는 그 기간에 `is_sample` 속성이 없거나 중간에 생겨서, 샘플과 실제를 나눈 1차↔2차 비교에 한계가 있습니다.

- `condition_applied`, `natural_language_parse_failed`: 12/11에 `is_sample` 추가. **1차 전체에 없음.**
- `rounding_changed`, `breakdown_opened`, `result_trust_rated`: 12/5에 `is_sample` 추가. **12/3~12/4 데이터에 없음.**
- 영수증 인식 이벤트(`receipt_upload_started` 등)는 샘플이 거치지 않는 단계라 `is_sample`을 붙이지 않습니다(항상 false). 샘플/실제 구분은 `sample_started`를 한 사용자인지로 합니다.
- `sample_started`의 `sample_type`은 12/11부터입니다. 이전은 모두 고깃집.
- `receipt_parse_succeeded.item_count`는 12/13부터 옵션 줄을 합친 뒤의 개수라 1차보다 작게 나올 수 있습니다(`merged_line_count`로 보정).
- 12/11 이후에만 있는 이벤트(`rules_preview_*`, `rules_input_retried`, `eating_mode_changed`, `sample_to_real_clicked`)와 12/13 이후의 새 이벤트(`items_confirmed`, `receipt_diff_*`)는 1차 데이터가 없어 비교할 수 없습니다.
- 1차 데이터는 `ut_round`가 없습니다. 1차 참여자와 개발 테스트를 분리하려면 날짜(12/3~12/10)와 사용자 목록으로 가려야 합니다.

## 2차 UT 차트 (Amplitude)

대시보드: [MOK 2차 UT vs 1차 UT](https://app.amplitude.com/analytics/tiny-bread-979186/dashboard/p0yu0v75) (프로젝트 912689, 시간대 Asia/Seoul). 한 줄에 **왼쪽 2차, 오른쪽 1차**를 같은 정의로 나란히 둡니다. 차트는 개인 공간에 있고 공유는 하지 않았습니다.

**필터 (모든 차트)**
- 2차: `ut_round = 2` AND `is_tester ≠ True`, 2026-12-13(KST) 이후. 사용자 속성 이름은 차트 정의에서 `gp:ut_round`, `gp:is_tester`입니다. 값은 문자열이라 `"2"`, `"True"`입니다.
- 1차: `ut_round` 없음 AND `is_tester ≠ True`, 12/3~12/10(KST). 1차에는 `ut_round`가 없어 개발 테스트가 섞였을 수 있습니다(날짜로만 구분).
- `is_tester ≠ True`는 값이 비어 있는 사용자도 포함합니다(= 테스터 표시가 없는 모든 사람).

**필터 검증 (2026-12-13, 시크릿 창에서 `?ut=2&tester=1`로 샘플 흐름 한 바퀴)**

| 조건 | 이벤트 수 |
| --- | --- |
| `ut_round = 2` 만 | 77 |
| `is_tester = True` 만 (위 77 + `?tester=1`만 붙여 들어간 기기 35) | 112 |
| **차트 필터** `ut_round = 2` AND `is_tester ≠ True` | **0** |

내 기록이 필터에서 빠지는 것을 확인했습니다. 그래서 지금 2차 차트는 모두 0이고, 참여자가 들어오면 채워집니다. 2차 차트가 0인 것은 정상입니다(정의 오류 아님). 속성 `ut_round`·`is_tester`와 새 이벤트 3개(`items_confirmed`, `receipt_diff_shown`, `receipt_diff_acked`)가 Amplitude에 들어오는 것도 확인했습니다. 1차 차트는 실제 숫자가 나옵니다(예: 퍼널 A 16 → 11 → 7 → 6).

테스트용 차트(이름 앞 `[테스트용]`, 필터 `ut_round = 2` AND `is_tester = True`)는 12/13 확인 후 삭제(Amplitude 화면에서 직접), 결과는 아래 표로 기록. 결과 분석에는 쓰지 않음. 12/13 현재 5개 중 4개를 지웠고 `말로 설명하기`([lp9cyzy8](https://app.amplitude.com/analytics/tiny-bread-979186/chart/lp9cyzy8)) 1개가 남아 있어 직접 지울 예정.

| 테스트용 차트 (12/13, 내 시크릿 창 기록) | 확인한 값 | 판단 |
| --- | --- | --- |
| 퍼널 A (샘플) | 샘플 시작 1 → 결과 1 → 공유 누름 1 → 공유 완료 0 | 정의 정상. 완료 0 이유는 아래 "이미지 저장과 공유 완료" |
| 퍼널 B (사진) | 업로드 1 → 인식 1 → 결과 1 → 공유 누름 0 | 정상 |
| 신뢰 질문 | yes 1 | 정상 |
| 말로 설명하기 | 적용 6, 실패 1, 미리보기 3, 다시 시도 0 | 정상 |
| 영수증 인식 | 업로드 1, 성공 1, 실패 0 | 정상 |
| 샘플→실제 전환 | 1 → 1 → 1 → 1 | 정상 (저장 한도로 저장하지 못한 채 확인만 함) |
| 항목 확인·합계 차이 상자 | `items_confirmed` 6, `receipt_diff_shown` 3, `receipt_diff_acked` 4, `item_edited` 0 | 정상 (위와 같음) |
| 항목 수정·삭제·추가 평균 (샘플) | 수정 0, 삭제 0.17, 추가 0.33 | 정상. 이 차트는 12/13에 2차 UT 대시보드에 저장함(아래 표) |

**이미지 저장과 공유 완료 (퍼널 A·B의 공유 완료 0)**
- 퍼널의 `share_clicked` → `share_completed`는 **"정산 내역 공유하기"(링크 공유)** 버튼의 이벤트입니다. "이미지로 저장하기"는 이 이벤트를 보내지 않습니다(이미지 저장이 완료로 세어지지 않음).
- 이미지 저장은 `image_saved`(누른 시점)만 있었고 완료 이벤트가 어느 경로에도 없었습니다. 2026-12-13에 `image_save_completed`(`save_route`: download / share)를 추가했습니다. 퍼널 A·B의 정의(이벤트 이름·의미)는 바꾸지 않았으므로 1차와 같은 정의로 비교됩니다.
- 테스트에서 완료가 0이었던 이유: 위 이유(이미지 저장은 링크 공유 완료로 세어지지 않음)가 맞습니다. 앞서 "Mac 크롬에서 `navigator.share`가 멈춰서"라고 적었던 것은 자동 검증용 크롬에서만 확인된 현상이고, 실제 Mac 크롬 기록에는 링크 공유의 `share_completed(web_share)`가 들어와 있어 원인으로 보지 않습니다.

**`image_save_completed` 실제 기록 확인 (12/13, 내 기록 `is_tester = True`, 배포 62215a4 이후)**

| 경로 | 기대 | 실제 | 판단 |
| --- | --- | --- | --- |
| `save_route=download` (PC) | 1 | 2 (04:36, 04:44 KST. 새 창마다 기기 ID가 달라 둘이 따로 잡힘) | 이미 한 번 먼저 시험한 기록이 있어 정상 |
| `save_route=share` (폰) | 2 (공유창 "이미지 저장" 1 + 카톡 1) | 2 (04:37, 04:45) | 두 건 모두 공유창 "이미지 저장" 시험으로 보이고, 카톡 공유(04:45:32)는 `image_saved`만 있고 완료 없음 |

- 카톡으로 보낼 때 완료가 안 들어온 이유(추정): iOS에서 카카오톡을 고르면 사파리가 백그라운드로 가서 `navigator.share`가 끝났다는 신호(Promise)가 오지 않거나 늦을 수 있습니다. 이미지는 카톡에 정상으로 갔습니다. 확인하지는 못했고, 이 경우 카톡 공유는 `image_saved`만 세어집니다.
- 정리: `share` 완료는 "공유창이 끝까지 닫힌 경우"의 하한값이고 카톡 같은 앱 이동 공유는 빠질 수 있으므로, 폰 저장 성공률을 `image_save_completed` ÷ `image_saved`로 읽으면 낮게 나옵니다.

| 차트 (2차 / 1차) | 보는 법 | 1차와 비교 |
| --- | --- | --- |
| 퍼널 A: 샘플 체험 → 결과 → 공유<br>[2차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/uqvd0lbr) · [1차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/1s2cq9ru) | 샘플 시작 → `result_viewed` → `share_clicked` → `share_completed`(1일 안). 단계별 전환율과 어디서 빠지는지 | 가능(같은 정의) |
| 퍼널 B: 영수증 사진 → 인식 → 결과 → 공유<br>[2차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/jseis9dw) · [1차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/76yftwaz) | `receipt_upload_started` → `receipt_parse_succeeded` → 결과 → 공유 | 가능(같은 정의) |
| 신뢰 질문 답변<br>[2차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/1oohv1rd) · [1차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/ksqgj0uc) | `result_trust_rated` 사용자 수를 `is_sample`·`answer`(yes/unsure)·`reason`으로 나눔 | 가능. 단 `is_sample`은 12/5부터라 1차 12/3~12/4는 (none) |
| 말로 설명하기<br>[2차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/dpclv51s) · [1차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/xlw372fm) | 적용(`condition_applied`)·실패(`natural_language_parse_failed`)·미리보기(`rules_preview_viewed`)·다시 시도(`rules_input_retried`). 재시도율 = 다시 시도 ÷ 미리보기 | 적용·실패만 가능. 미리보기·다시 시도는 12/11 이후 이벤트라 1차는 0(정상). `condition_applied`에는 칩 적용도 섞여 있어 말로 설명하기만 보려면 `method`로 나눠야 함. `is_sample`은 1차 전체에 없음 |
| 영수증 인식<br>[2차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/nn5eimm0) · [1차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/3h9mr5oa) | 업로드·성공·실패 건수. 2차는 성공을 `duration_range`(under_5s/5_10s/10_20s/over_20s), 실패를 `reason`으로 나눔 | 건수는 가능. `duration_range`는 12/13부터라 1차에 없음 |
| 샘플 → 실제 영수증 전환<br>[2차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/id073a3c) · — | 샘플 시작 → 결과 → `sample_to_real_clicked` → `receipt_upload_started` | 불가(2차 전용). `sample_to_real_clicked`가 12/11부터 |
| 항목 수정·삭제·추가 평균<br>[2차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/e86tsr0q) · — | `items_confirmed`의 `edited_count`·`deleted_count`·`added_count` 평균을 `is_sample`로 나눔(막대). 값이 0.5면 두 번에 한 번 꼴로 한 항목을 고쳤다는 뜻 | 불가(2차 전용). `items_confirmed`가 12/13부터 |
| 항목 확인·합계 차이 상자<br>[2차](https://app.amplitude.com/analytics/tiny-bread-979186/chart/etk9hotw) · — | `items_confirmed`·`receipt_diff_shown`·`receipt_diff_acked`·`item_edited`를 `is_sample`로 나눔. 확인 비율 = diff_acked ÷ diff_shown | 불가(2차 전용). 앞의 3개는 12/13부터. `item_edited`만 1차에도 있음. 수정·삭제·추가 개수 평균은 바로 위 차트 |

**읽을 때 주의**
- 퍼널은 사용자 기준, 1일 안에 이어진 경우만 셉니다. 값이 작아서(1차도 사용자 10~20명) 비율보다 실제 사람 수를 같이 봅니다.
- 2차 차트의 날짜는 12/13 이후로 고정되어 있어, 참여자가 늘면 차트의 날짜 범위가 "12/13부터 지금까지"인지 확인하세요.
- 1차와 `is_sample`로 나눠 비교할 수 없는 항목은 위 "1차 UT 데이터와 비교할 때의 한계" 절과 각 차트 설명에 적혀 있습니다.

## UT 중 수정 이력 (2차 UT)
2차 UT 요청을 **2026-12-13 15:36 (KST)** 에 우디디자인랩 단톡방으로 보냈다(링크 `mok-split.vercel.app/?ut=2`). 아래는 발송 **이후** 배포한 수정이다(git log 기준). Amplitude에서 전후를 나눠 볼 때는 `ut_round = 2` 위에 이벤트 시각(Asia/Seoul)으로 **12/13 15:36**, 아래 각 행의 시각을 기준선으로 쓴다.

| 시각(KST) | 커밋 | 한 줄 설명 | 영향을 받는 화면·지표 |
|---|---|---|---|
| 17:10 | `8daf30d` | 말로 설명하기: "음료·음식" 같은 종류 말을 종류 규칙으로 해석(전엔 "'음료' 항목을 찾지 못했어요"), 인식 때 음료→음식 분류 보정, 종류 항목이 없을 때만 별도 문구 | `rules_preview_viewed`의 `rejected_reasons`에 `category_not_found` 추가. `item_not_found` 비율이 이 시점 전후로 달라질 수 있음 |
| 17:16 | `1976032` | 메뉴 이름 매칭: 괄호 안 단어로도 찾기, 여러 메뉴에 걸리면 되묻기, 콜라·사이다 최소 별칭 | `rejected_reasons`에 `item_ambiguous` 추가. 전엔 "제로"처럼 여러 메뉴에 걸리면 둘 다에 적용됐음 |
| 17:23 | `0ee3b72` | 메뉴별 화면: 조건 때문에 빠진 사람 안내 문구 변경("혜주는 '음료 빼고' 조건이라 빠져 있어요 / 사람별 조건에서 바꿀 수 있어요") | 문구만 바뀜(이벤트 변화 없음) |

- 전후를 나눠 볼 만한 지표: `natural_language_parse_failed`·`rules_preview_viewed`(`rejected_reasons`: `item_not_found`, 새 이유 `category_not_found`·`item_ambiguous`), 말로 설명하기 성공률(`condition_applied` 대비). 17:10 이전과 이후는 같은 문장이라도 해석이 달라질 수 있어 한 묶음으로 합치지 않는다.
- 발송 직전에 이미 올라가 있던 수정(`2b56b44` 15:17 "적용된 조건이 없어요" 박스 확인형·CTA "이대로 결과 보기", `a9e5ba6` 15:22 적용 안 한 박스 문구)은 참여자 전원이 처음부터 본 버전이라 전후 비교 대상이 아니다. 결과 보기 이탈은 이 버전 기준으로 읽는다.
- 이 표에 없는 변경은 발송 이후 배포하지 않았다. 이후 수정이 생기면 이 표에 행을 추가한다.

## 자동 수집 이벤트 (Amplitude SDK)

| 이벤트 이름 | 언제 보내나 | 이 숫자로 판단할 것 |
| --- | --- | --- |
| `[Amplitude] Page Viewed` | 페이지 진입과 경로 변경 때마다 (`pathOnly`) | 단계별 화면 도달·이탈 (홈 → 항목 → 참석자 → 결과 → 공유 페이지). `/s/…`는 `/s/[id]`로 묶여 들어온다 |
| `session_start` / `session_end` | 세션 시작·종료 | 세션 수, 체류 시간 |

그 밖의 자동 수집(폼 입력·제출, 클릭, 파일 다운로드, 답답함 클릭, 네트워크, 웹 바이탈, 성능, 유입 경로)은 모두 꺼져 있습니다.

## 주요 퍼널

1. 시작: `sample_started` 또는 `receipt_upload_started`
2. 인식: `receipt_parse_succeeded` (실패 시 `receipt_parse_failed` → `manual_entry_selected`)
3. 조건: `condition_applied`
4. 완료: `result_viewed` → `breakdown_opened`, `result_trust_rated`
5. 공유: `share_clicked` → `share_completed` → `share_link_opened` → `share_page_cta_clicked`

## 이름 규칙

규칙: 소문자_밑줄, `목적어_과거형`. 모든 이벤트가 이 규칙을 따릅니다.

이름을 바꾸면 Amplitude에서 이벤트가 둘로 갈라지므로, 이미 쌓인 데이터가 있을 때는 바꾸는 날짜를 기록해 두세요.

| 날짜 | 변경 |
| --- | --- |
| 2026-12-03 | `manual_entry` → `manual_entry_selected`, `natural_language_failed` → `natural_language_parse_failed` (테스트 데이터뿐일 때 변경). `share_completed` 추가 |
| 2026-12-11 | `rules_preview_viewed`의 `rejected_reasons`에 `no_alcohol` 추가 |
| 2026-12-11 | `rules_input_retried`에 `text_changed`(boolean) 추가 |
| 2026-12-11 | `rules_preview_edited`에 `removed_count` 추가. 이전에 확인 단계를 없애며 뺐던 `removed_count`(확인 단계에서 뺀 개수)와 이름은 같지만 의미가 다르다: **한 번의 ×로 빠진 규칙 수**(개별 줄 1, 묶음 줄 2 이상). `remaining_count`는 줄이 아니라 규칙 기준으로 그대로 |
| 2026-12-11 | 참석자 화면에 메뉴별 보기 추가: `eating_mode_changed` 신규, `condition_applied.method`에 `menu_picker` 추가 |
| 2026-12-11 | 카페 샘플 추가로 `sample_started`에 `sample_type`(restaurant / cafe) 속성 추가. 이전 데이터는 속성이 없으면 고깃집 샘플 |
| 2026-12-11 | `sample_to_real_clicked` 추가 (샘플 결과 화면의 "내 영수증으로 해 보기") |
| 2026-12-11 | 결과 화면 신뢰 질문 UI만 변경(링크 → 버튼 두 개 + 이유 칩). 문구·`answer`·`reason` 값과 기록 시점은 그대로라 1차 UT와 비교 가능 |
| 2026-12-11 | `rules_preview_viewed`의 `rejected_reasons`에 `unsupported_amount`, `unsupported_late` 추가(기존 `unsupported_condition`은 그 밖의 미지원 조건) |
| 2026-12-11 | 말로 설명하기 반영 결과 이벤트 추가: `rules_preview_viewed`, `rules_preview_edited`, `rules_input_retried`. 확인 단계(이대로 적용)가 없어서 `rules_preview_edited`는 ×로 뺄 때만 기록하고 `action`을 제거, `rules_input_retried`의 trigger는 zero_rules / partial 두 가지 |
| 2026-12-11 | `condition_applied`, `natural_language_parse_failed`에 `is_sample` 추가 |
| 2026-12-03 | 말로 설명하기 응답이 10초를 넘으면 `natural_language_parse_failed`(reason: `timeout`)를 기록하고 다시 시도 버튼을 보여줌 |
| 2026-12-03 | `natural_language_parse_failed`의 reason에 `not_understood`, `round_unavailable` 추가, 실패 안내가 뜨는 모든 경로에서 기록 |
| 2026-12-03 | `breakdown_opened`, `result_trust_rated` 추가 |
| 2026-12-03 | `share_page_cta_clicked` 추가 (공유 페이지 하단 "MOK으로 나도 정산하기" 버튼) |
| 2026-12-04 | `formInteractions` 자동 수집을 꺼서 `[Amplitude] Form Started` / `Form Submitted`가 더 이상 들어오지 않음 (`[Amplitude] Element Changed`·`Element Clicked`는 `elementInteractions`가 꺼져 있으므로 새로 들어오지 않아야 함) |
| 2026-12-05 | `rounding_changed`, `breakdown_opened`, `result_trust_rated`에 `is_sample` 추가. 이 날짜 이전 데이터에는 이 속성이 없어 샘플/실제 구분이 안 됨 (`result_viewed`는 원래 있음) |
| 2026-12-13 | 링크 공유: 공유창을 열다 실패해 복사로 넘어가면 `share_clicked`는 web_share, `share_completed`는 link_copy로 기록됨(정의 변경 없음, 폴백 구분 가능) |
| 2026-12-13 | `rules_preview_viewed`의 `rejected_reasons`에 `category_not_found` 추가("음료" 같은 종류 말인데 영수증에 그 종류 항목이 없을 때. 전에는 `item_not_found`로 섞여 있었음) |
| 2026-12-13 | `rules_preview_viewed`의 `rejected_reasons`에 `item_ambiguous` 추가("제로"처럼 여러 메뉴에 걸려 되묻는 경우) |
| 2026-12-13 | `image_save_completed` 추가(`save_route`: download / share). `image_saved`(누른 시점)는 그대로 |
| 2026-12-13 | 2차 UT 차트 대시보드 추가(문서 "2차 UT 차트" 절) |
| 2026-12-13 | 2차 UT 준비: `items_confirmed`, `receipt_diff_shown`, `receipt_diff_acked` 추가. `receipt_parse_succeeded`에 `merged_line_count`·`duration_range`, `receipt_parse_failed`에 `duration_range`, `rules_preview_viewed`에 `zero_amount_only` 추가. 사용자 속성 `ut_round`(`?ut=2`), `is_tester`(`?tester=1`) 추가. `item_count`는 옵션 줄 합친 뒤의 개수로 의미가 바뀜(12/13 `f7b84be`) |

## 읽을 때 주의할 점

이름은 규칙에 맞지만 기록 시점 때문에 의미를 읽을 때 주의할 이벤트입니다.

- `image_saved`: 저장 버튼을 누른 시점에 기록하므로 실제 저장 성공 여부와는 다릅니다.
- `share_clicked`: 링크 생성 전에 기록하므로 "항목이 너무 많아 링크를 만들 수 없어요"로 실패한 경우도 포함됩니다. 실제로 공유가 끝난 수는 `share_completed`로 봅니다.
