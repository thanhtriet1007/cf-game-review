import type { Locale } from '@/types/settings';
import type { MoveClassification, ReviewStage } from '@/types/review';

export interface I18nStrings {
  appName: string;
  tagline: string;
  fairPlay: {
    lockedActiveContest: string;
    lockedPretestsOnly: string;
    lockedNotAccepted: string;
    lockedNotOwner: string;
    lockedNotLoggedIn: string;
    zeroHintsBadge: string;
  };
  trigger: {
    buttonLabel: string;
    openCachedLabel: string;
    analyzingLabel: string;
    reReviewLabel: string;
  };
  moves: Record<MoveClassification, { label: string; shortDesc: string }>;
  stages: Record<ReviewStage, string>;
  overlay: {
    accuracy: string;
    estimatedRating: string;
    keyMomentsOnly: string;
    allMoves: string;
    showBestLine: string;
    hideBestLine: string;
    yourComplexity: string;
    optimalComplexity: string;
    journeyTitle: string;
    journeySingleShot: string;
    antiHackTitle: string;
    antiHackClean: string;
    coachTitle: string;
    thinkingTrace: string;
    exportMarkdown: string;
    copiedMarkdown: string;
    reAnalyze: string;
    prevMove: string;
    nextMove: string;
    keyboardHint: string;
    attemptLabel: string;
    diffTitle: string;
    noDiffAvailable: string;
    linesLabel: string;
    close: string;
    openSettings: string;
    habitsTitle: string;
    summaryTab: string;
    replayTab: string;
    journeyTab: string;
  };
  settings: {
    title: string;
    insightsTab: string;
    engineTab: string;
    providerLabel: string;
    endpointLabel: string;
    modelLabel: string;
    languageLabel: string;
    testConnection: string;
    testing: string;
    connected: string;
    disconnected: string;
    refreshModels: string;
    save: string;
    saved: string;
    stripBoilerplate: string;
    stripBoilerplateHint: string;
    maxJourneyLabel: string;
    statusBadgesLabel: string;
    corsTitle: string;
    corsDesc: string;
    recommendedModelsTitle: string;
    noModelsFound: string;
  };
  insights: {
    title: string;
    emptyState: string;
    totalReviewed: string;
    avgAccuracy: string;
    avgPerformance: string;
    cleanAcRate: string;
    moveDistribution: string;
    recurringHabits: string;
    tagBreakdown: string;
    recentMatches: string;
    deleteReview: string;
    searchPlaceholder: string;
  };
  popup: {
    engineOnline: string;
    engineOffline: string;
    activeModel: string;
    openDashboard: string;
    openSettings: string;
    recentReviews: string;
    noReviewsYet: string;
    fairPlayPromise: string;
  };
}

export const VI_STRINGS: I18nStrings = {
  appName: 'CF Game Review',
  tagline: 'Đánh giá bài AC Codeforces chuẩn phong cách Chess.com — 100% AI Local',
  fairPlay: {
    lockedActiveContest: '🔒 Khóa trong lúc contest đang diễn ra / chấm system test (Fair Play)',
    lockedPretestsOnly: '🔒 Mới qua Pretests — chỉ mở khóa Game Review sau khi Accepted (OK)',
    lockedNotAccepted: '🔒 Chỉ mở khóa Game Review cho bài đã Accepted (không gợi ý khi chưa AC)',
    lockedNotOwner: '🔒 Bạn chỉ nên review bài AC của chính tài khoản đang đăng nhập',
    lockedNotLoggedIn: '🔒 Vui lòng đăng nhập Codeforces để dùng Game Review',
    zeroHintsBadge: 'Zero-Hint · Post-AC Only',
  },
  trigger: {
    buttonLabel: 'Game Review',
    openCachedLabel: 'Xem lại Game Review',
    analyzingLabel: 'Engine đang phân tích...',
    reReviewLabel: 'Phân tích lại',
  },
  moves: {
    brilliant: { label: 'Brilliant', shortDesc: 'Ý tưởng / tối ưu đột phá cực bén' },
    great: { label: 'Great', shortDesc: 'Bước ngoặt quyết định nút thắt của bài' },
    best: { label: 'Best', shortDesc: 'Độ phức tạp tối ưu, cài đặt sắc nét' },
    book: { label: 'Book', shortDesc: 'Thuật toán / mẫu chuẩn sách giáo khoa CP' },
    good: { label: 'Good', shortDesc: 'Ổn định, dễ đọc, có thể tinh gọn thêm' },
    inaccuracy: { label: 'Inaccuracy', shortDesc: 'Hơi cồng kềnh hoặc dư hệ số hằng/log' },
    mistake: { label: 'Mistake', shortDesc: 'Overkill hoặc cài đặt mong manh sát giới hạn' },
    miss: { label: 'Miss', shortDesc: 'Bỏ lỡ cách giải ngắn gọn / tối ưu hơn hẳn' },
    blunder: { label: 'Blunder (Hackable)', shortDesc: 'Lỗi nghiêm trọng / dễ bị hack nhưng lọt test yếu' },
  },
  stages: {
    idle: 'Sẵn sàng',
    fairplay_check: 'Kiểm tra Fair-Play & trạng thái contest...',
    collecting_journey: 'Đang thu thập đề bài & hành trình nộp bài (WA/TLE → AC)...',
    static_analysis: 'Đang chạy Anti-Hack Radar & phân tách block code...',
    llm_thinking: 'Local AI Engine đang phân tích nước đi...',
    calibrating: 'Đang tính Accuracy % & Performance Rating...',
    done: 'Hoàn tất Game Review',
    error: 'Có lỗi khi phân tích',
  },
  overlay: {
    accuracy: 'Độ chính xác',
    estimatedRating: 'Phong độ ước tính',
    keyMomentsOnly: 'Chỉ điểm nóng',
    allMoves: 'Tất cả bước',
    showBestLine: 'Xem Best Line (Tối ưu)',
    hideBestLine: 'Ẩn Best Line',
    yourComplexity: 'Code của bạn',
    optimalComplexity: 'Tối ưu đề xuất',
    journeyTitle: 'Eval Graph — Hành trình chinh phục AC',
    journeySingleShot: 'AC ngay lần nộp đầu tiên (1-Shot Clean AC)!',
    antiHackTitle: 'Anti-Hack Radar (Kiểm tra bẫy Codeforces)',
    antiHackClean: 'Không phát hiện bẫy hack kinh điển nào trên Codeforces.',
    coachTitle: 'AI Coach',
    thinkingTrace: 'Xem chuỗi suy luận (Thinking)',
    exportMarkdown: 'Xuất Markdown',
    copiedMarkdown: 'Đã copy Markdown!',
    reAnalyze: 'Chạy lại',
    prevMove: 'Bước trước',
    nextMove: 'Bước tiếp',
    keyboardHint: 'Dùng phím ← / → để duyệt từng bước như xem ván cờ',
    attemptLabel: 'Lần nộp',
    diffTitle: 'Thay đổi so với lần nộp trước',
    noDiffAvailable: 'Lần nộp đầu tiên hoặc không lấy được diff.',
    linesLabel: 'Dòng',
    close: 'Đóng',
    openSettings: 'Cài đặt AI',
    habitsTitle: 'Thói quen / Mẫu lỗi ghi nhận',
    summaryTab: 'Tổng quan',
    replayTab: 'Duyệt nước đi',
    journeyTab: 'Hành trình AC',
  },
  settings: {
    title: 'Cài đặt CF Game Review',
    insightsTab: 'Thống kê Insights',
    engineTab: 'Cấu hình AI Local',
    providerLabel: 'Local AI Server',
    endpointLabel: 'Địa chỉ Endpoint',
    modelLabel: 'Model sử dụng',
    languageLabel: 'Ngôn ngữ UI & AI Coach',
    testConnection: 'Kiểm tra kết nối',
    testing: 'Đang kiểm tra...',
    connected: 'Đã kết nối Local AI',
    disconnected: 'Chưa kết nối được',
    refreshModels: 'Tải danh sách model',
    save: 'Lưu cài đặt',
    saved: 'Đã lưu!',
    stripBoilerplate: 'Tự động ẩn template CP thừa khi gửi AI',
    stripBoilerplateHint: 'Giữ nguyên số dòng gốc nhưng lược bỏ macro/typedef dài để model 7B–14B tập trung vào logic chính.',
    maxJourneyLabel: 'Số lần nộp tối đa phân tích trong Hành trình AC',
    statusBadgesLabel: 'Hiện badge điểm Accuracy trên trang My Submissions',
    corsTitle: 'Hướng dẫn mở quyền gọi từ Extension cho Ollama (nếu gặp lỗi 403)',
    corsDesc: 'Chạy lệnh PowerShell sau và khởi động lại Ollama:',
    recommendedModelsTitle: 'Gợi ý model tối ưu theo cấu hình máy',
    noModelsFound: 'Chưa tìm thấy model nào. Chạy "ollama pull qwen2.5-coder:7b" hoặc load model trong LM Studio.',
  },
  insights: {
    title: 'Personal CP Insights',
    emptyState: 'Chưa có bài AC nào được review. Hãy mở một bài Accepted trên Codeforces và bấm "Game Review"!',
    totalReviewed: 'Bài đã review',
    avgAccuracy: 'Accuracy TB',
    avgPerformance: 'Phong độ TB',
    cleanAcRate: 'Tỷ lệ 1-Shot AC',
    moveDistribution: 'Phân bố nước đi (Move Distribution)',
    recurringHabits: 'Lỗi / Thói quen hay lặp lại',
    tagBreakdown: 'Accuracy theo chủ đề Codeforces',
    recentMatches: 'Lịch sử Game Review gần đây',
    deleteReview: 'Xóa',
    searchPlaceholder: 'Tìm theo tên bài, mã bài hoặc tag...',
  },
  popup: {
    engineOnline: 'Local AI Sẵn sàng',
    engineOffline: 'Local AI Chưa bật',
    activeModel: 'Model đang chọn',
    openDashboard: 'Mở Insights Dashboard',
    openSettings: 'Cài đặt Engine',
    recentReviews: 'Bài AC vừa review',
    noReviewsYet: 'Mở bất kỳ bài Accepted nào trên Codeforces để bắt đầu Game Review.',
    fairPlayPromise: 'Zero hints khi đang giải · Chỉ mở khóa sau khi AC ngoài giờ thi',
  },
};

export const EN_STRINGS: I18nStrings = {
  appName: 'CF Game Review',
  tagline: 'Chess.com-style post-AC AI Game Review for Codeforces — 100% Local AI',
  fairPlay: {
    lockedActiveContest: '🔒 Locked during active contest / system testing (Fair Play)',
    lockedPretestsOnly: '🔒 Pretests passed only — Game Review unlocks after Accepted (OK)',
    lockedNotAccepted: '🔒 Game Review unlocks strictly after Accepted (no hints while solving)',
    lockedNotOwner: '🔒 Game Review is limited to your own logged-in AC submissions',
    lockedNotLoggedIn: '🔒 Please sign in to Codeforces to use Game Review',
    zeroHintsBadge: 'Zero-Hint · Post-AC Only',
  },
  trigger: {
    buttonLabel: 'Game Review',
    openCachedLabel: 'View Game Review',
    analyzingLabel: 'Engine analyzing...',
    reReviewLabel: 'Re-analyze',
  },
  moves: {
    brilliant: { label: 'Brilliant', shortDesc: 'Unexpected insight or sharp complexity breakthrough' },
    great: { label: 'Great', shortDesc: 'Pivotal turning point solving the core bottleneck' },
    best: { label: 'Best', shortDesc: 'Optimal complexity and crisp implementation' },
    book: { label: 'Book', shortDesc: 'Standard textbook CP pattern or template' },
    good: { label: 'Good', shortDesc: 'Solid approach with minor room to tighten' },
    inaccuracy: { label: 'Inaccuracy', shortDesc: 'Suboptimal constant factor or extra log overhead' },
    mistake: { label: 'Mistake', shortDesc: 'Over-engineered or tight TL/ML margin' },
    miss: { label: 'Miss', shortDesc: 'Missed a significantly cleaner or simpler formulation' },
    blunder: { label: 'Blunder (Hackable)', shortDesc: 'Serious flaw or CF hack vector that survived weak tests' },
  },
  stages: {
    idle: 'Ready',
    fairplay_check: 'Checking Fair-Play & contest phase...',
    collecting_journey: 'Collecting problem context & submission journey (WA/TLE → AC)...',
    static_analysis: 'Running Anti-Hack Radar & code block segmenter...',
    llm_thinking: 'Local AI Engine evaluating your moves...',
    calibrating: 'Calibrating Accuracy % & Performance Rating...',
    done: 'Game Review Ready',
    error: 'Analysis failed',
  },
  overlay: {
    accuracy: 'Accuracy',
    estimatedRating: 'Game Rating',
    keyMomentsOnly: 'Key Moments',
    allMoves: 'All Moves',
    showBestLine: 'Show Best Line',
    hideBestLine: 'Hide Best Line',
    yourComplexity: 'Your Solution',
    optimalComplexity: 'Optimal Line',
    journeyTitle: 'Eval Graph — Submission Journey to AC',
    journeySingleShot: '1-Shot Clean AC on the very first submission!',
    antiHackTitle: 'Anti-Hack Radar (Codeforces Pitfalls)',
    antiHackClean: 'No classic Codeforces hack vectors detected.',
    coachTitle: 'AI Coach',
    thinkingTrace: 'Inspect Thinking Trace',
    exportMarkdown: 'Export Markdown',
    copiedMarkdown: 'Copied Markdown!',
    reAnalyze: 'Re-run',
    prevMove: 'Prev',
    nextMove: 'Next',
    keyboardHint: 'Use ← / → arrow keys to step through moves like a chess game',
    attemptLabel: 'Attempt',
    diffTitle: 'Diff from previous attempt',
    noDiffAvailable: 'First attempt or source diff unavailable.',
    linesLabel: 'Lines',
    close: 'Close',
    openSettings: 'AI Settings',
    habitsTitle: 'Habits / Patterns Detected',
    summaryTab: 'Overview',
    replayTab: 'Move Replay',
    journeyTab: 'AC Journey',
  },
  settings: {
    title: 'CF Game Review Settings',
    insightsTab: 'Personal Insights',
    engineTab: 'Local AI Engine',
    providerLabel: 'Local AI Server',
    endpointLabel: 'Endpoint URL',
    modelLabel: 'Active Model',
    languageLabel: 'UI & AI Coach Language',
    testConnection: 'Test Connection',
    testing: 'Testing...',
    connected: 'Local AI Connected',
    disconnected: 'Connection Failed',
    refreshModels: 'Refresh Models',
    save: 'Save Settings',
    saved: 'Saved!',
    stripBoilerplate: 'Strip unused CP boilerplate before sending to AI',
    stripBoilerplateHint: 'Preserves exact original line numbers while collapsing long macros/typedefs so 7B–14B models focus on core logic.',
    maxJourneyLabel: 'Max attempts to analyze in AC Journey',
    statusBadgesLabel: 'Show Accuracy badges on My Submissions page',
    corsTitle: 'Allow Extension Origin for Ollama (if hitting HTTP 403)',
    corsDesc: 'Run this PowerShell command and restart Ollama:',
    recommendedModelsTitle: 'Recommended local models by hardware tier',
    noModelsFound: 'No models detected. Run "ollama pull qwen2.5-coder:7b" or load a model in LM Studio.',
  },
  insights: {
    title: 'Personal CP Insights',
    emptyState: 'No AC solutions reviewed yet. Open any Accepted submission on Codeforces and click "Game Review"!',
    totalReviewed: 'Matches Reviewed',
    avgAccuracy: 'Avg Accuracy',
    avgPerformance: 'Avg Game Rating',
    cleanAcRate: '1-Shot AC Rate',
    moveDistribution: 'Move Distribution',
    recurringHabits: 'Recurring Habits & Pitfalls',
    tagBreakdown: 'Accuracy by Codeforces Tag',
    recentMatches: 'Recent Game Reviews',
    deleteReview: 'Delete',
    searchPlaceholder: 'Search by problem name, code, or tag...',
  },
  popup: {
    engineOnline: 'Local AI Ready',
    engineOffline: 'Local AI Offline',
    activeModel: 'Active Model',
    openDashboard: 'Open Insights Dashboard',
    openSettings: 'Engine Settings',
    recentReviews: 'Recent Reviews',
    noReviewsYet: 'Open any Accepted Codeforces submission to start your first Game Review.',
    fairPlayPromise: 'Zero hints while solving · Unlocks post-AC outside live contests',
  },
};

export function getStrings(locale: Locale): I18nStrings {
  return locale === 'en' ? EN_STRINGS : VI_STRINGS;
}
