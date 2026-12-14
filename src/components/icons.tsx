import {
  Camera,
  Check,
  ChevronDown as LucideChevronDown,
  ChevronLeft as LucideChevronLeft,
  CircleAlert,
  CircleCheck,
  Image as LucideImage,
  LoaderCircle,
  Pencil,
  Plus,
  X,
  type LucideProps,
} from "lucide-react";

/**
 * 아이콘은 Lucide 하나만 쓴다. 선 굵기는 2로 고정하고, 크기는 16/20/24 세 단계뿐이다.
 * 같은 아이콘은 어디서나 같은 크기가 되도록 아이콘마다 크기를 여기서 한 번만 정한다(화면에서 크기를 넘기지 않는다).
 */
export const ICON_SIZE = { sm: 16, md: 20, lg: 24 } as const;

type Props = Pick<LucideProps, "className">;

function make(Icon: typeof X, size: number) {
  return function MokIcon({ className }: Props) {
    return <Icon size={size} strokeWidth={2} aria-hidden="true" className={className} />;
  };
}

/** 닫기·삭제 ×: 어디서나 20 */
export const XIcon = make(X, ICON_SIZE.md);
/** 아래 화살표(펼치기·은행 선택): 어디서나 20 */
export const ChevronDown = ({ open, className = "" }: Props & { open?: boolean }) => (
  <LucideChevronDown
    size={ICON_SIZE.md}
    strokeWidth={2}
    aria-hidden="true"
    className={`shrink-0 transition-transform ${open ? "rotate-180" : ""} ${className}`}
  />
);
/** 뒤로 가기: 24 */
export const ChevronLeft = make(LucideChevronLeft, ICON_SIZE.lg);
/** 경고·오류 안내: 20 */
export const WarnIcon = make(CircleAlert, ICON_SIZE.md);
/** 반영됐다는 안내(원 안 체크): 20. 색은 쓰는 곳에서 정한다 */
export const DoneIcon = make(CircleCheck, ICON_SIZE.md);
/** 확인(체크): 16 */
export const CheckIcon = make(Check, ICON_SIZE.sm);
/** 연필(편집): 16 */
export const EditIcon = make(Pencil, ICON_SIZE.sm);
/** 더하기: 20 */
export const PlusIcon = make(Plus, ICON_SIZE.md);
/** 영수증 올리기 시트의 카메라·이미지: 24 */
export const CameraIcon = make(Camera, ICON_SIZE.lg);
export const ImageIcon = make(LucideImage, ICON_SIZE.lg);
/**
 * 로딩 스피너(버튼 안 로딩): 20, 선 굵기 2. 몬타주 Circular(링 하나가 도는 모양)를 참고한 Lucide 아이콘이다.
 * 색은 글자색을 따른다(currentColor). 모션 줄이기 설정이면 돌지 않고 멈춘 링만 보인다.
 */
export const SpinnerIcon = ({ className = "" }: Props) => (
  <LoaderCircle size={ICON_SIZE.md} strokeWidth={2} aria-hidden="true" className={`shrink-0 animate-spin motion-reduce:animate-none ${className}`} />
);
