import {
 formatVisualStyleTag,
 parseBpmFromFeel,
 type OtoAction,
 type OtoBridgeResponse,
 type OtoTrack,
 type YomiRadarAxis,
} from '@animatch/shared';
import type pg from 'pg';
import { OTO_CATALOG_EXTRA } from './otoCatalogExtra.js';

const TRACK_HARMONIC_META: Record<string, { camelotKey: string; energy: number }> = {
 'oto-plastic-love': { camelotKey: '8A', energy: 0.66 },
 'oto-stay-with-me': { camelotKey: '9A', energy: 0.58 },
 'oto-ride-on-time': { camelotKey: '9B', energy: 0.78 },
 'oto-remember-summer-days': { camelotKey: '8B', energy: 0.72 },
 'oto-arurian-dance': { camelotKey: '7A', energy: 0.34 },
 'oto-feather': { camelotKey: '8A', energy: 0.48 },
 'oto-yume-utsutsu': { camelotKey: '7B', energy: 0.32 },
 'oto-for-lovers': { camelotKey: '6B', energy: 0.3 },
 'oto-porcelain': { camelotKey: '6A', energy: 0.24 },
 'oto-asleep-among-endives': { camelotKey: '5B', energy: 0.22 },
 'oto-two-months': { camelotKey: '9A', energy: 0.74 },
 'oto-potage': { camelotKey: '10B', energy: 0.79 },
 'oto-eureka': { camelotKey: '10A', energy: 0.76 },
 'oto-marunouchi-sadistic': { camelotKey: '8A', energy: 0.62 },
 'oto-parade': { camelotKey: '11A', energy: 0.8 },
 'oto-labyrinth': { camelotKey: '9A', energy: 0.78 },
 'oto-polyrhythm': { camelotKey: '10B', energy: 0.84 },
 'oto-telecaster-stripes': { camelotKey: '11A', energy: 0.91 },
 'oto-senbonzakura-wagakki': { camelotKey: '12A', energy: 0.95 },
 'oto-rising-shamisen': { camelotKey: '11A', energy: 0.88 },
 'oto-summer-hisaishi': { camelotKey: '7B', energy: 0.54 },
 'oto-shinunoga-ewa': { camelotKey: '7A', energy: 0.64 },
 'oto-yoru-ni-kakeru': { camelotKey: '10A', energy: 0.86 },
 'oto-meltdown-vocaloid': { camelotKey: '12A', energy: 0.93 },
};

export function isAllowedOtoAudioUrl(rawUrl: string): boolean {
 try {
  const u = new URL(rawUrl);
  if (u.protocol !== 'https:') return false;
  const host = u.hostname.toLowerCase();
  return host.endsWith('.apple.com') || host.endsWith('.mzstatic.com');
 } catch {
  return false;
 }
}

interface SeedTrack {
 id: string;
 title: string;
 artist: string;
 album: string;
 year: number;
 itunesQuery: string;
 lyricsQuery?: { trackName: string; artistName: string };
 isInstrumental?: boolean;
 musicGenres: string[];
 moods: string[];
 era: string;
 bpmFeel: string;
 camelotKey?: string;
 energy?: number;
 visualAffinities: string[];
 animeDNAHints: string[];
 culturalStory: string;
 songMeaning: string | null;
 previewUrl?: string | null;
 artworkUrl?: string;
 appleMusicUrl?: string;
 fromDb?: boolean;
}

export interface DomainFeedbackRow {
 itemId: string;
 action: string;
 title: string;
 tags: string[];
 meta?: Record<string, string>;
}

/** Authentic Japanese music catalog spanning City Pop, Shibuya-kei, Jazz-Hop, Math Rock,
 *  Shoegaze, Acoustic Folk, Electronic/Ambient & Wagakki — zero generic Anime OP/EDs. */
const OTO_CATALOG: SeedTrack[] = [
 {
  id: 'oto-plastic-love',
  title: 'Plastic Love',
  artist: 'Mariya Takeuchi',
  album: 'VARIETY',
  year: 1984,
  itunesQuery: 'Mariya Takeuchi Plastic Love',
  lyricsQuery: { trackName: 'Plastic Love', artistName: 'Mariya Takeuchi' },
  musicGenres: ['City Pop', 'Disco Funk'],
  moods: ['Retro Glamour', 'Nostalgic Night', 'Urban Groove'],
  era: '1980s',
  bpmFeel: 'Mid-groove 102 BPM',
  visualAffinities: ['style_retro_cel', 'era_1980s', 'tone_neon', 'palette_vibrant'],
  animeDNAHints: ['Romance', 'Drama', 'Slice of Life', 'Adult Cast', 'Retro'],
  culturalStory: 'Biểu tượng bất tử của kỷ nguyên City Pop Tokyo thập niên 80 — giai điệu bassline mượt mà gợi ánh đèn cao tốc Shuto ban đêm.',
  songMeaning: 'Đằng sau nhịp disco hào nhoáng là nỗi cô đơn của một cô gái từng bị tổn thương sâu sắc trong tình yêu. Cô tự nhủ chỉ coi những cuộc tình về sau như "tình yêu nhựa" hời hợt để không còn phải đau lòng, nhưng sâu thẳm vẫn khao khát ai đó chân thành phá vỡ lớp vỏ phòng vệ ấy.',
 },
 {
  id: 'oto-stay-with-me',
  title: 'Mayonaka no Door / Stay With Me',
  artist: 'Miki Matsubara',
  album: 'Pocket Park',
  year: 1979,
  itunesQuery: 'Miki Matsubara Stay With Me',
  lyricsQuery: { trackName: 'Mayonaka no Door', artistName: 'Miki Matsubara' },
  musicGenres: ['City Pop', 'Soul Pop'],
  moods: ['Bittersweet', 'Nostalgic Night', 'Velvet'],
  era: '1980s',
  bpmFeel: 'Mid-groove 110 BPM',
  visualAffinities: ['style_retro_cel', 'era_1980s', 'era_1970s', 'tone_warm'],
  animeDNAHints: ['Romance', 'Drama', 'Music', 'Adult Cast'],
  culturalStory: 'Thu âm năm 1979 khi Miki mới 19 tuổi, bản hit mở đường cho làn sóng City Pop kết hợp jazz Mỹ và tâm sự đô thị Nhật Bản.',
  songMeaning: 'Lời thì thầm khắc khoải trước "cánh cửa nửa đêm" khi một mối tình đã tan vỡ nhưng ký ức vẫn còn nguyên vẹn — hình ảnh hai tách cà phê nguội và chiếc áo khoác còn vương mùi cũ khắc họa nỗi tiếc nuối không muốn người ấy rời xa.',
 },
 {
  id: 'oto-ride-on-time',
  title: 'RIDE ON TIME',
  artist: 'Tatsuro Yamashita',
  album: 'RIDE ON TIME',
  year: 1980,
  itunesQuery: 'Tatsuro Yamashita Ride On Time',
  lyricsQuery: { trackName: 'RIDE ON TIME', artistName: 'Tatsuro Yamashita' },
  musicGenres: ['City Pop', 'Jazz Funk'],
  moods: ['Sunlit', 'Euphoric', 'Coastal Breeze'],
  era: '1980s',
  bpmFeel: 'Upbeat 119 BPM',
  visualAffinities: ['style_retro_cel', 'lighting_bright_airy', 'palette_vibrant', 'era_1980s'],
  animeDNAHints: ['Adventure', 'Comedy', 'Slice of Life', 'Sports'],
  culturalStory: 'Âm thanh mùa hè rực rỡ nhất của Tatsuro Yamashita — tiếng kèn brass phóng khoáng như chuyến tàu chạy dọc bờ biển Shonan.',
  songMeaning: 'Khúc ca tôn vinh khoảnh khắc sống trọn vẹn trong hiện tại: hãy để dòng thời gian cuốn đi mọi âu lo, hòa nhịp cùng ánh nắng và tình yêu đang hiện hữu trước mắt.',
 },
 {
  id: 'oto-remember-summer-days',
  title: 'Remember Summer Days',
  artist: 'Anri',
  album: 'TIMELY!!',
  year: 1983,
  itunesQuery: 'Anri Remember Summer Days',
  lyricsQuery: { trackName: 'Remember Summer Days', artistName: 'Anri' },
  musicGenres: ['City Pop', 'Boogie'],
  moods: ['Coastal Breeze', 'Sunlit', 'Nostalgic Night'],
  era: '1980s',
  bpmFeel: 'Groovy 114 BPM',
  visualAffinities: ['style_warm_nostalgic', 'palette_pastel', 'lighting_bright_airy', 'era_1980s'],
  animeDNAHints: ['Slice of Life', 'Romance', 'School'],
  culturalStory: 'Nhịp synth-boogie lấp lánh của Anri tái hiện hoàn hảo bầu không khí mùa hè Nhật Bản thập niên 80.',
  songMeaning: 'Hoài niệm về một mùa hè rực rỡ đã khép lại — những chiều gió biển, ánh nắng vỡ tan trên mặt nước và mối tình mùa hạ dù đã qua đi vẫn để lại dư vị ngọt ngào mỗi khi nhớ lại.',
 },
 {
  id: 'oto-arurian-dance',
  title: 'Aruarian Dance',
  artist: 'Nujabes',
  album: 'Modal Soul / Departure',
  year: 2004,
  itunesQuery: 'Nujabes Aruarian Dance',
  isInstrumental: true,
  musicGenres: ['Lo-Fi Jazz-Hop', 'Instrumental Hip-Hop'],
  moods: ['Meditative', 'Warm Nostalgic', 'Rainy Chill'],
  era: '2000s',
  bpmFeel: 'Laid-back 88 BPM',
  visualAffinities: ['style_warm_nostalgic', 'style_painterly_watercolor', 'tone_warm', 'era_2000s'],
  animeDNAHints: ['Samurai', 'Historical', 'Slice of Life', 'Iyashikei', 'Adventure'],
  culturalStory: 'Kiệt tác Jazz-Hop của cố producer Nujabes — tiếng guitar acoustic hòa cùng nhịp trống boom-bap tạo nên không gian tĩnh tại đặc trưng.',
  songMeaning: 'Tác phẩm hòa tấu không lời (Instrumental) lấy mẫu guitar từ "The Lamp Is Low" của Laurindo Almeida — diễn tả tinh thần "vô thường" và sự tĩnh tâm giữa hành trình dài cô độc, như bước chân ung dung của lữ khách sau cơn mưa.',
 },
 {
  id: 'oto-feather',
  title: 'Feather (feat. Cise Starr & Akin)',
  artist: 'Nujabes',
  album: 'Modal Soul',
  year: 2005,
  itunesQuery: 'Nujabes Feather',
  lyricsQuery: { trackName: 'Feather', artistName: 'Nujabes' },
  musicGenres: ['Lo-Fi Jazz-Hop', 'Jazz Rap'],
  moods: ['Uplifting Chill', 'Warm Nostalgic', 'Dreamy'],
  era: '2000s',
  bpmFeel: 'Smooth 92 BPM',
  visualAffinities: ['style_pastel_dreamy', 'style_warm_nostalgic', 'palette_pastel', 'tone_warm'],
  animeDNAHints: ['Slice of Life', 'Drama', 'Iyashikei', 'Music'],
  culturalStory: 'Tiếng piano jazz nhẹ như lông vũ của Nujabes — cầu nối kinh điển giữa jazz phương Tây và sự tinh tế trầm lắng của Nhật Bản.',
  songMeaning: 'Bài thơ rap suy tưởng về tự do nội tâm: buông bỏ định kiến, giận dữ và áp lực đời thường để tâm trí nhẹ bẫng như chiếc lông vũ bay theo gió, tìm lại bình yên và ý nghĩa chân thật của cuộc sống.',
 },
 {
  id: 'oto-yume-utsutsu',
  title: 'Yume Utsutsu (夢うつつ)',
  artist: 'Lamp',
  album: 'Yume',
  year: 2014,
  itunesQuery: 'Lamp Yume Utsutsu',
  lyricsQuery: { trackName: 'Yume Utsutsu', artistName: 'Lamp' },
  musicGenres: ['Shibuya-kei', 'Jazz Pop'],
  moods: ['Dreamy', 'Velvet', 'Bittersweet'],
  era: '2010s',
  bpmFeel: 'Gentle 86 BPM',
  visualAffinities: ['style_pastel_dreamy', 'palette_pastel', 'palette_muted', 'era_2010s'],
  animeDNAHints: ['Romance', 'Drama', 'Slice of Life', 'Psychological'],
  culturalStory: 'Ban nhạc indie Lamp kế thừa tinh thần Shibuya-kei và Bossa Nova với hòa âm phức tạp, mềm mại như giấc mơ ban trưa.',
  songMeaning: '"Yume Utsutsu" nghĩa là trạng thái nửa mơ nửa tỉnh — bài hát khắc họa cảm giác chênh vênh nhưng êm dịu giữa ký ức và thực tại, nơi những hình bóng yêu thương hiện lên mờ ảo như ánh nắng chiều xuyên qua rèm cửa.',
 },
 {
  id: 'oto-for-lovers',
  title: 'For Lovers (恋人へ)',
  artist: 'Lamp',
  album: 'Koibito e',
  year: 2004,
  itunesQuery: 'Lamp Koibito e',
  lyricsQuery: { trackName: 'Koibito e', artistName: 'Lamp' },
  musicGenres: ['Shibuya-kei', 'Indie Jazz'],
  moods: ['Bittersweet', 'Rainy Chill', 'Velvet'],
  era: '2000s',
  bpmFeel: 'Soft 82 BPM',
  visualAffinities: ['style_painterly_watercolor', 'palette_muted', 'tone_cool', 'era_2000s'],
  animeDNAHints: ['Romance', 'Drama', 'School', 'Slice of Life'],
  culturalStory: 'Album cult classic của Tokyo indie thập niên 2000 — tiếng sáo, guitar dây nilon và giọng hát thì thầm đầy chất thơ.',
  songMeaning: 'Bức thư tình viết trong lặng lẽ gửi đến "người yêu dấu" — chấp nhận rằng những ngày tháng dịu dàng nhất có thể tan biến theo mùa, nhưng vẻ đẹp mong manh ấy vẫn đáng để trân trọng trọn vẹn.',
 },
 {
  id: 'oto-porcelain',
  title: 'Porcelain',
  artist: 'Ichiko Aoba',
  album: 'Windswept Adan',
  year: 2020,
  itunesQuery: 'Ichiko Aoba Porcelain',
  lyricsQuery: { trackName: 'Porcelain', artistName: 'Ichiko Aoba' },
  musicGenres: ['Acoustic Folk', 'Chamber Ambient'],
  moods: ['Ethereal', 'Meditative', 'Melancholic'],
  era: '2020s',
  bpmFeel: 'Free-flowing 74 BPM',
  visualAffinities: ['style_painterly_watercolor', 'style_pastel_dreamy', 'lighting_bright_airy', 'era_2020s'],
  animeDNAHints: ['Fantasy', 'Iyashikei', 'Drama', 'Adventure', 'Mystery'],
  culturalStory: 'Ichiko Aoba tạo nên thứ âm nhạc cổ điển đương đại chỉ bằng guitar cổ điển và tiếng hát trong vắt như làn gió biển Okinawa.',
  songMeaning: 'Nằm trong album concept như nhạc phim cho một bộ phim không tồn tại, bài hát ví những ký ức và sinh mệnh mong manh như đồ sứ trắng — cần được nâng niu bằng sự tĩnh lặng và lòng trắc ẩn.',
 },
 {
  id: 'oto-asleep-among-endives',
  title: 'Asleep Among Endives',
  artist: 'Ichiko Aoba',
  album: 'Single',
  year: 2022,
  itunesQuery: 'Ichiko Aoba Asleep Among Endives',
  lyricsQuery: { trackName: 'Asleep Among Endives', artistName: 'Ichiko Aoba' },
  musicGenres: ['Acoustic Folk', 'Ambient'],
  moods: ['Ethereal', 'Dreamy', 'Warm Nostalgic'],
  era: '2020s',
  bpmFeel: 'Slow 72 BPM',
  visualAffinities: ['style_painterly_watercolor', 'palette_pastel', 'era_2020s'],
  animeDNAHints: ['Iyashikei', 'Fantasy', 'Drama', 'CGDCT'],
  culturalStory: 'Một bài ru ngủ dịu dàng giữa thiên nhiên — hoàn hảo cho những tâm hồn yêu vẻ đẹp tĩnh lặng của anime đời thường và kỳ ảo trầm.',
  songMeaning: 'Bài hát ru dịu dàng mời người nghe buông bỏ mệt mỏi, chìm vào giấc ngủ bình yên giữa thiên nhiên, cỏ cây và ánh trăng — như lời vỗ về dành cho một tâm hồn nhạy cảm.',
 },
 {
  id: 'oto-two-months',
  title: 'Goodbye (グッドバイ)',
  artist: 'toe',
  album: 'For Long Tomorrow',
  year: 2009,
  itunesQuery: 'toe Goodbye',
  lyricsQuery: { trackName: 'Goodbye', artistName: 'toe' },
  musicGenres: ['Math Rock', 'Post-Rock'],
  moods: ['Cathartic', 'Intricate', 'Bittersweet'],
  era: '2000s',
  bpmFeel: 'Dynamic 126 BPM',
  visualAffinities: ['style_sketchy_ink', 'style_cinematic_atmospheric', 'lighting_high_contrast'],
  animeDNAHints: ['Drama', 'Psychological', 'Music', 'Sports', 'Action'],
  culturalStory: 'Ban nhạc Math Rock hàng đầu Tokyo — tiếng trống kỹ thuật bùng nổ đan xen guitar réo rắt tạo cao trào cảm xúc vỡ òa.',
  songMeaning: 'Lời từ biệt không bi lụy mà bùng nổ và giải phóng: khi nhịp trống và tiếng guitar chồng lớp dâng trào ở đoạn cuối, "Goodbye" trở thành nghi thức khép lại một chương cũ để bước tiếp mạnh mẽ hơn.',
 },
 {
  id: 'oto-potage',
  title: 'potage',
  artist: 'tricot',
  album: '3',
  year: 2017,
  itunesQuery: 'tricot potage',
  lyricsQuery: { trackName: 'potage', artistName: 'tricot' },
  musicGenres: ['Math Rock', 'Indie J-Rock'],
  moods: ['Energetic', 'Intricate', 'Playful'],
  era: '2010s',
  bpmFeel: 'Crisp 134 BPM',
  visualAffinities: ['style_dynamic_action', 'style_moe_vibrant', 'palette_vibrant', 'era_2010s'],
  animeDNAHints: ['Music', 'Comedy', 'Action', 'School', 'CGDCT'],
  culturalStory: 'Tứ tấu nữ từ Kyoto nổi tiếng toàn cầu với nhịp lẻ biến hóa khó lường nhưng giai điệu vẫn bắt tai và giàu năng lượng.',
  songMeaning: 'Dùng ẩn dụ món súp đặc (potage) ấm nóng nhưng khó đoán, bài hát nói về những cảm xúc lẫn lộn, ngọt ngào xen lẫn bồn chồn khi đứng trước sự thay đổi trong một mối quan hệ.',
 },
 {
  id: 'oto-eureka',
  title: 'Eureka',
  artist: 'Kinoko Teikoku (きのこ帝国)',
  album: 'eureka',
  year: 2013,
  itunesQuery: 'Kinoko Teikoku eureka',
  lyricsQuery: { trackName: 'Eureka', artistName: 'Kinoko Teikoku' },
  musicGenres: ['Shoegaze', 'Dream Pop'],
  moods: ['Melancholic', 'Cathartic', 'Atmospheric'],
  era: '2010s',
  bpmFeel: 'Driving 118 BPM',
  visualAffinities: ['style_cinematic_atmospheric', 'tone_cool', 'palette_muted', 'era_2010s'],
  animeDNAHints: ['Drama', 'Psychological', 'Romance', 'Coming of Age'],
  culturalStory: 'Bức tường âm thanh guitar fuzz đặc trưng của Shoegaze Nhật Bản — buồn bã nhưng bùng nổ và giải phóng cảm xúc.',
  songMeaning: 'Khoảnh khắc bừng tỉnh ("Eureka!") giữa nỗi cô đơn tuổi trẻ: dù thành phố rộng lớn và lạnh lẽo, việc tìm thấy một ánh sáng nhỏ hay một con người hiểu mình đủ để thắp sáng cả màn đêm.',
 },
 {
  id: 'oto-marunouchi-sadistic',
  title: 'Marunouchi Sadistic',
  artist: 'Sheena Ringo (椎名林檎)',
  album: 'Muzai Moratorium',
  year: 1999,
  itunesQuery: 'Sheena Ringo Marunouchi Sadistic',
  lyricsQuery: { trackName: 'Marunouchi Sadistic', artistName: 'Sheena Ringo' },
  musicGenres: ['Acid Jazz Rock', 'Shibuya-kei'],
  moods: ['Noir Chic', 'Rebellious', 'Urban Groove'],
  era: '1990s',
  bpmFeel: 'Swinging 100 BPM',
  visualAffinities: ['style_monochrome_noir', 'lighting_dark_noir', 'style_gritty_seinen', 'era_1990s'],
  animeDNAHints: ['Mystery', 'Psychological', 'Adult Cast', 'Drama', 'Music'],
  culturalStory: 'Bản anthem huyền thoại của khu phố tài chính Tokyo qua lăng kính jazz nổi loạn và quyến rũ của Sheena Ringo.',
  songMeaning: 'Châm biếm sắc sảo cuộc sống công sở gò bó ở khu tài chính Marunouchi và Ginza: nhân vật chính mơ ước thoát khỏi nhịp sống lặp lại bằng âm nhạc, cây guitar Rickenbacker và sự tự do phóng khoáng của nghệ sĩ.',
 },
 {
  id: 'oto-parade',
  title: 'Parade (パレード)',
  artist: 'Susumu Hirasawa',
  album: 'Byakkoya',
  year: 2006,
  itunesQuery: 'Susumu Hirasawa Parade',
  lyricsQuery: { trackName: 'Parade', artistName: 'Susumu Hirasawa' },
  musicGenres: ['Avant-Garde Synth', 'Art Pop'],
  moods: ['Surreal', 'Hypnotic', 'Cybernetic'],
  era: '2000s',
  bpmFeel: 'Marching 122 BPM',
  visualAffinities: ['style_surreal_avantgarde', 'style_cyberpunk_neon', 'palette_vibrant'],
  animeDNAHints: ['Psychological', 'Sci-Fi', 'Avant Garde', 'Mystery', 'Cyberpunk'],
  culturalStory: 'Âm nhạc điện tử siêu thực của bậc thầy Susumu Hirasawa — kết hợp synth công nghiệp với hợp xướng đầy mê hoặc.',
  songMeaning: 'Đoàn diễu hành siêu thực của tiềm thức và cơn mê tập thể (gắn liền với thế giới giấc mơ của Paprika): phơi bày sự hỗn loạn giữa lý trí, công nghệ và những ham muốn ẩn sâu trong tâm trí con người.',
 },
 {
  id: 'oto-labyrinth',
  title: 'Labyrinth (ラビリンス)',
  artist: 'MONDO GROSSO (feat. Hikari Mitsushima)',
  album: 'Nando Demo Atarashiku Umareru',
  year: 2017,
  itunesQuery: 'Mondo Grosso Labyrinth',
  lyricsQuery: { trackName: 'Labyrinth', artistName: 'MONDO GROSSO' },
  musicGenres: ['Electronic House', 'Nu-Disco'],
  moods: ['Urban Groove', 'Neon Night', 'Hypnotic'],
  era: '2010s',
  bpmFeel: 'Club 122 BPM',
  visualAffinities: ['style_cyberpunk_neon', 'tone_neon', 'lighting_dark_noir', 'era_2010s'],
  animeDNAHints: ['Sci-Fi', 'Cyberpunk', 'Mystery', 'Romance', 'Adult Cast'],
  culturalStory: 'Dải synth house đầy mê hoặc quay one-shot giữa những con hẻm neon Hong Kong/Tokyo — đậm chất đô thị đêm hiện đại.',
  songMeaning: 'Ẩn dụ về "mê cung" của tình yêu và đô thị về đêm: càng cố tìm lối ra bằng lý trí, ta càng bị cuốn sâu hơn vào ánh đèn neon, cảm xúc mơ hồ và sự mê hoặc không thể cưỡng lại.',
 },
 {
  id: 'oto-polyrhythm',
  title: 'Polyrhythm',
  artist: 'Perfume',
  album: 'GAME',
  year: 2007,
  itunesQuery: 'Perfume Polyrhythm',
  lyricsQuery: { trackName: 'Polyrhythm', artistName: 'Perfume' },
  musicGenres: ['Technopop', 'Electropop'],
  moods: ['Futuristic', 'Energetic', 'Crisp'],
  era: '2000s',
  bpmFeel: 'Electro 128 BPM',
  visualAffinities: ['style_modern_glossy', 'style_3d_cgi', 'style_cyberpunk_neon', 'tone_neon'],
  animeDNAHints: ['Sci-Fi', 'Music', 'Mecha', 'Comedy'],
  culturalStory: 'Yasutaka Nakata và Perfume định nghĩa lại J-Pop tương lai với nhịp polyrhythm điện tử sắc sảo và mỹ học công nghệ.',
  songMeaning: 'Được viết cho chiến dịch tái chế tại Nhật Bản, bài hát khéo léo lồng ghép thông điệp vòng tuần hoàn (nhịp lặp polyrhythm) vào cảm xúc rung động tinh khôi khi hai tâm hồn cộng hưởng cùng tần số.',
 },
 {
  id: 'oto-telecaster-stripes',
  title: 'Telecaster Stripes',
  artist: 'Polkadot Stingray',
  album: 'Zenchi Zennou',
  year: 2017,
  itunesQuery: 'Polkadot Stingray Telecaster Stripes',
  lyricsQuery: { trackName: 'Telecaster Stripes', artistName: 'Polkadot Stingray' },
  musicGenres: ['J-Rock', 'Funk Rock'],
  moods: ['Energetic', 'Sharp', 'Playful'],
  era: '2010s',
  bpmFeel: 'Fast 145 BPM',
  visualAffinities: ['style_dynamic_action', 'style_modern_glossy', 'lighting_high_contrast'],
  animeDNAHints: ['Action', 'Sports', 'Music', 'Shounen'],
  culturalStory: 'Tiếng guitar Telecaster sắc như dao cạo của Polkadot Stingray — đại diện cho thế hệ J-Rock thành thị đầy tốc độ.',
  songMeaning: 'Bản tuyên ngôn đầy tự tin và tinh nghịch của tuổi trẻ thành thị: không sợ bị phán xét, sẵn sàng phá vỡ khuôn mẫu bằng cá tính sắc bén như tiếng guitar Telecaster vang lên giữa đêm.',
 },
 {
  id: 'oto-senbonzakura-wagakki',
  title: 'Senbonzakura (Wagakki Version)',
  artist: 'WagakkiBand',
  album: 'Vocalo Zanmai',
  year: 2014,
  itunesQuery: 'WagakkiBand Senbonzakura',
  lyricsQuery: { trackName: 'Senbonzakura', artistName: 'WagakkiBand' },
  musicGenres: ['Wagakki Rock', 'Traditional Fusion'],
  moods: ['Epic', 'Traditional', 'Energetic'],
  era: '2010s',
  bpmFeel: 'Driving 154 BPM',
  visualAffinities: ['style_dynamic_action', 'lighting_high_contrast', 'palette_vibrant'],
  animeDNAHints: ['Historical', 'Samurai', 'Mythology', 'Action', 'Fantasy'],
  culturalStory: 'Đàn shamisen, sáo shakuhachi và trống taiko truyền thống hòa cùng guitar rock hiện đại — giao thoa văn hóa Nhật xưa và nay.',
  songMeaning: 'Lấy bối cảnh thời kỳ Tây hóa đầu thế kỷ 20 (Taisho Roman), hình ảnh "nghìn cây hoa anh đào bay trong đêm" tượng trưng cho sự giao thoa rực rỡ nhưng đầy biến động giữa truyền thống Nhật Bản và kỷ nguyên hiện đại.',
 },
 {
  id: 'oto-rising-shamisen',
  title: 'Rising',
  artist: 'Yoshida Brothers',
  album: 'Frontier',
  year: 2003,
  itunesQuery: 'Yoshida Brothers Rising',
  isInstrumental: true,
  musicGenres: ['Tsugaru Shamisen', 'Traditional Fusion'],
  moods: ['Epic', 'Fierce', 'Traditional'],
  era: '2000s',
  bpmFeel: 'Fierce 138 BPM',
  visualAffinities: ['style_sketchy_ink', 'style_dynamic_action', 'lighting_high_contrast'],
  animeDNAHints: ['Samurai', 'Historical', 'Martial Arts', 'Action'],
  culturalStory: 'Hai anh em nhà Yoshida đưa đàn Tsugaru-jamisen vùng Aomori lên sân khấu thế giới với tốc độ gảy dây như bão táp.',
  songMeaning: 'Tác phẩm hòa tấu không lời (Instrumental) truyền tải tinh thần bất khuất vùng tuyết trắng Tsugaru: tiếng gảy dây bachi dồn dập như ý chí vươn lên vượt qua nghịch cảnh.',
 },
 {
  id: 'oto-summer-hisaishi',
  title: 'Summer',
  artist: 'Joe Hisaishi',
  album: 'Kikujiro Original Soundtrack',
  year: 1999,
  itunesQuery: 'Joe Hisaishi Summer',
  isInstrumental: true,
  musicGenres: ['Modern Classical', 'Piano Orchestral'],
  moods: ['Warm Nostalgic', 'Sunlit', 'Innocence'],
  era: '1990s',
  bpmFeel: 'Breezy 108 BPM',
  visualAffinities: ['style_warm_nostalgic', 'style_painterly_watercolor', 'lighting_bright_airy', 'era_1990s'],
  animeDNAHints: ['Slice of Life', 'Adventure', 'Iyashikei', 'Drama', 'Kids'],
  culturalStory: 'Giai điệu piano kinh điển của Joe Hisaishi — chỉ cần 4 nốt mở đầu là gợi ngay ký ức mùa hè nông thôn Nhật Bản.',
  songMeaning: 'Bản hòa tấu piano & dàn dây không lời (Instrumental) gói trọn sự hồn nhiên, ấm áp và chút bâng khuâng của chuyến đi mùa hè tuổi thơ — nơi những niềm vui giản dị nhất ở lại suốt đời.',
 },
 {
  id: 'oto-shinunoga-ewa',
  title: 'Shinunoga E-Wa',
  artist: 'Fujii Kaze',
  album: 'HELP EVER HURT NEVER',
  year: 2020,
  itunesQuery: 'Fujii Kaze Shinunoga E-Wa',
  lyricsQuery: { trackName: 'Shinunoga E-Wa', artistName: 'Fujii Kaze' },
  musicGenres: ['J-Pop Soul', 'Neo-Kayokyoku'],
  moods: ['Velvet', 'Dramatic', 'Bittersweet'],
  era: '2020s',
  bpmFeel: 'Groovy 105 BPM',
  visualAffinities: ['style_gothic_dark', 'lighting_dark_noir', 'style_modern_glossy', 'era_2020s'],
  animeDNAHints: ['Romance', 'Drama', 'Psychological', 'Adult Cast'],
  culturalStory: 'Fujii Kaze kết hợp chất Kayokyoku cổ điển Nhật với R&B hiện đại tạo nên bản tình ca đầy kịch tính lan tỏa toàn cầu.',
  songMeaning: 'Bề ngoài là lời thề tình yêu cuồng nhiệt ("thà chết còn hơn phải rời xa em"), nhưng chính Fujii Kaze chia sẻ bài hát còn mang tầng nghĩa sâu hơn về việc tìm thấy "bản thể lý tưởng / ánh sáng bên trong chính mình" mà ta không bao giờ muốn đánh mất.',
 },
 {
  id: 'oto-yoru-ni-kakeru',
  title: 'Racing into the Night (夜に駆ける)',
  artist: 'YOASOBI',
  album: 'THE BOOK',
  year: 2019,
  itunesQuery: 'YOASOBI Racing into the Night',
  lyricsQuery: { trackName: 'Yoru ni Kakeru', artistName: 'YOASOBI' },
  musicGenres: ['J-Pop', 'Electro Pop'],
  moods: ['Neon Night', 'Bittersweet', 'Energetic'],
  era: '2020s',
  bpmFeel: 'Fast 130 BPM',
  visualAffinities: ['style_moe_vibrant', 'style_cyberpunk_neon', 'palette_vibrant', 'tone_neon'],
  animeDNAHints: ['Drama', 'Romance', 'Music', 'Psychological'],
  culturalStory: 'Trào lưu "tiểu thuyết hóa thành âm nhạc" của Nhật Bản hiện đại — giai điệu pop rực rỡ ẩn chứa câu chuyện đêm đầy tâm trạng.',
  songMeaning: 'Chuyển thể từ truyện ngắn "Thanatos no Yuuwaku", bài hát đối lập giai điệu sôi động với nội dung nặng chiều sâu tâm lý về nỗ lực níu giữ người mình thương khỏi sự tuyệt vọng, để rồi nhận ra nỗi cô độc đằng sau bóng đêm.',
 },
 {
  id: 'oto-meltdown-vocaloid',
  title: 'Tell Your World',
  artist: 'livetune feat. Hatsune Miku',
  album: 'Re:Dial',
  year: 2012,
  itunesQuery: 'livetune Tell Your World',
  lyricsQuery: { trackName: 'Tell Your World', artistName: 'livetune' },
  musicGenres: ['Vocaloid', 'Electro Pop'],
  moods: ['Futuristic', 'Euphoric', 'Playful'],
  era: '2010s',
  bpmFeel: 'Upbeat 150 BPM',
  visualAffinities: ['style_moe_vibrant', 'palette_vibrant', 'lighting_bright_airy', 'era_2010s'],
  animeDNAHints: ['Music', 'Sci-Fi', 'Idols (Female)', 'Slice of Life'],
  culturalStory: 'Văn hóa Vocaloid độc nhất vô nhị của cộng đồng sáng tạo Nhật Bản — nơi giọng hát tổng hợp kết nối hàng triệu nghệ sĩ trẻ.',
  songMeaning: 'Lời cổ vũ dành cho mọi người sáng tạo: những giai điệu hay cảm xúc nhỏ bé nhất trong lòng bạn, khi được cất tiếng và chia sẻ ra thế giới, đều có thể kết nối và chạm tới vô số trái tim khác.',
 },
 ...OTO_CATALOG_EXTRA,
];

/** Map Anime Taste DNA (genres + themes + visual styles) -> target Japanese music moods & genres. */
export function mapAnimeDnaToMusicVibe(
 topGenres: string[],
 topThemes: string[],
 topVisual: string[],
): { targetMoods: string[]; targetMusicGenres: string[] } {
 const all = new Set([...topGenres, ...topThemes, ...topVisual].map(s => s.toLowerCase()));
 const moods = new Set<string>();
 const genres = new Set<string>();

 const has = (...keys: string[]) => keys.some(k => [...all].some(x => x.includes(k.toLowerCase())));

 if (has('era_1980s', 'era_1970s', 'style_retro_cel', 'vintage_style')) {
  genres.add('City Pop');
  moods.add('Retro Glamour');
  moods.add('Nostalgic Night');
 }
 if (has('style_cyberpunk_neon', 'tone_neon', 'cyberpunk', 'sci-fi', 'mecha')) {
  genres.add('Electronic House');
  genres.add('Technopop');
  genres.add('Avant-Garde Synth');
  moods.add('Neon Night');
  moods.add('Futuristic');
 }
 if (has('style_warm_nostalgic', 'iyashikei', 'slice of life', 'painterly', 'pastel')) {
  genres.add('Lo-Fi Jazz-Hop');
  genres.add('Acoustic Folk');
  genres.add('Shibuya-kei');
  moods.add('Warm Nostalgic');
  moods.add('Meditative');
  moods.add('Dreamy');
 }
 if (has('psychological', 'mystery', 'noir', 'gothic', 'dark', 'thriller')) {
  genres.add('Acid Jazz Rock');
  genres.add('Shoegaze');
  genres.add('Avant-Garde Synth');
  moods.add('Noir Chic');
  moods.add('Melancholic');
  moods.add('Surreal');
 }
 if (has('action', 'sports', 'dynamic_action', 'shounen')) {
  genres.add('Math Rock');
  genres.add('J-Rock');
  moods.add('Energetic');
  moods.add('Cathartic');
 }
 if (has('samurai', 'historical', 'mythology')) {
  genres.add('Wagakki Rock');
  genres.add('Tsugaru Shamisen');
  genres.add('Lo-Fi Jazz-Hop');
  moods.add('Traditional');
  moods.add('Epic');
 }
 if (has('romance', 'drama')) {
  genres.add('Shibuya-kei');
  genres.add('City Pop');
  moods.add('Bittersweet');
  moods.add('Velvet');
 }
 if (genres.size === 0) {
  genres.add('City Pop');
  genres.add('Lo-Fi Jazz-Hop');
  genres.add('Math Rock');
 }
 if (moods.size === 0) {
  moods.add('Nostalgic Night');
  moods.add('Warm Nostalgic');
 }
 return { targetMoods: [...moods].slice(0, 6), targetMusicGenres: [...genres].slice(0, 6) };
}

/** Enrich tracks with real 30-second audio preview + album cover via Apple iTunes JP Search API (no API key). */
async function enrichWithItunesPreview(tracks: SeedTrack[]): Promise<Map<string, { previewUrl: string | null; artworkUrl: string; appleMusicUrl?: string }>> {
 const results = new Map<string, { previewUrl: string | null; artworkUrl: string; appleMusicUrl?: string }>();
 await Promise.allSettled(
  tracks.slice(0, 12).map(async t => {
   const ctrl = new AbortController();
   const timer = setTimeout(() => ctrl.abort(), 3200);
   try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(t.itunesQuery)}&country=JP&media=music&entity=song&limit=1`;
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return;
    const json = await res.json() as { results?: Array<{ previewUrl?: string; artworkUrl100?: string; trackViewUrl?: string }> };
    const hit = json?.results?.[0];
    if (!hit) return;
    const artwork = hit.artworkUrl100 ? hit.artworkUrl100.replace('100x100bb', '600x600bb') : '';
    results.set(t.id, {
     previewUrl: hit.previewUrl || null,
     artworkUrl: artwork,
     appleMusicUrl: hit.trackViewUrl,
    });
   } catch {
    // Non-fatal: fallback to search links
   } finally {
    clearTimeout(timer);
   }
  }),
 );
 return results;
}

let bgWarmingInFlight = false;
function warmRemainingPreviewsInBackground(seeds: SeedTrack[]) {
 if (bgWarmingInFlight || seeds.length === 0) return;
 bgWarmingInFlight = true;
 void (async () => {
  try {
   for (let i = 0; i < seeds.length; i += 6) {
    const batch = seeds.slice(i, i + 6).filter(s => !previewCache.has(s.id));
    if (!batch.length) continue;
    const fetched = await enrichWithItunesPreview(batch);
    for (const [id, info] of fetched) previewCache.set(id, info);
    await new Promise(r => setTimeout(r, 350));
   }
  } finally {
   bgWarmingInFlight = false;
  }
 })();
}

/** On-demand single-track iTunes JP preview resolver for lazy hydration when user selects any track from the expanded catalog. */
export async function fetchOtoTrackPreview(trackId: string): Promise<{
 id: string;
 previewUrl: string | null;
 streamUrl: string | null;
 artworkUrl: string;
 appleMusicUrl?: string;
} | null> {
 const seed = OTO_CATALOG.find(x => x.id === trackId);
 if (!seed) return null;
 const cached = previewCache.get(seed.id);
 if (cached) {
  return {
   id: seed.id,
   previewUrl: cached.previewUrl,
   streamUrl: cached.previewUrl ? `/api/musubi/oto/stream?url=${encodeURIComponent(cached.previewUrl)}` : null,
   artworkUrl: cached.artworkUrl,
   appleMusicUrl: cached.appleMusicUrl,
  };
 }
 const fetched = await enrichWithItunesPreview([seed]);
 const info = fetched.get(seed.id) ?? { previewUrl: null, artworkUrl: '' };
 if (info.previewUrl || info.artworkUrl) previewCache.set(seed.id, info);
 return {
  id: seed.id,
  previewUrl: info.previewUrl,
  streamUrl: info.previewUrl ? `/api/musubi/oto/stream?url=${encodeURIComponent(info.previewUrl)}` : null,
  artworkUrl: info.artworkUrl,
  appleMusicUrl: info.appleMusicUrl,
 };
}

/** Real live iTunes JP Search discovery so users can expand Sonic Orbit with extra real Japanese tracks on demand. */
export async function discoverItunesJpTracks(query: string, limit = 12): Promise<OtoTrack[]> {
 const clean = query.trim();
 if (!clean) return [];
 const ctrl = new AbortController();
 const timer = setTimeout(() => ctrl.abort(), 5000);
 try {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(clean)}&country=JP&media=music&entity=song&limit=${Math.min(20, Math.max(4, limit))}`;
  const res = await fetch(url, { signal: ctrl.signal });
  if (!res.ok) return [];
  const json = await res.json() as {
   results?: Array<{
    trackId?: number;
    trackName?: string;
    artistName?: string;
    collectionName?: string;
    releaseDate?: string;
    primaryGenreName?: string;
    previewUrl?: string;
    artworkUrl100?: string;
    trackViewUrl?: string;
   }>;
  };
  const camelotCycle = ['7A', '8A', '9A', '10A', '8B', '9B', '7B', '11A'];
  const out: OtoTrack[] = [];
  const seen = new Set<string>();
  for (const r of json?.results ?? []) {
   if (!r?.trackId || !r?.trackName || !r?.artistName || !r?.previewUrl) continue;
   const dedupKey = `${r.artistName.toLowerCase()}::${r.trackName.toLowerCase()}`;
   if (seen.has(dedupKey)) continue;
   seen.add(dedupKey);
   const year = r.releaseDate && /^\d{4}/.test(r.releaseDate) ? Number(r.releaseDate.slice(0, 4)) : 2020;
   const era = year < 1980 ? '1970s' : year < 1990 ? '1980s' : year < 2000 ? '1990s' : year < 2010 ? '2000s' : year < 2020 ? '2010s' : '2020s';
   const genre = r.primaryGenreName || 'J-Pop';
   const gLower = genre.toLowerCase();
   const bpm = gLower.includes('rock') || gLower.includes('metal')
    ? 136
    : gLower.includes('electronic') || gLower.includes('dance')
      ? 124
      : gLower.includes('jazz') || gLower.includes('hip-hop') || gLower.includes('r&b')
        ? 98
        : gLower.includes('classical') || gLower.includes('ambient')
          ? 82
          : 112;
   const energy = gLower.includes('rock') || gLower.includes('dance') ? 0.8 : gLower.includes('ambient') || gLower.includes('classical') ? 0.34 : 0.62;
   const camelotKey = camelotCycle[Number(r.trackId) % camelotCycle.length];
   const artworkUrl = r.artworkUrl100 ? r.artworkUrl100.replace('100x100bb', '600x600bb') : '';
   const q = encodeURIComponent(`${r.artistName} ${r.trackName}`);
   out.push({
    id: `oto-itunes-${r.trackId}`,
    title: r.trackName,
    artist: r.artistName,
    album: r.collectionName || 'Single',
    year,
    musicGenres: [genre, clean.length <= 24 ? clean : 'Japanese Music'].filter((v, i, a) => a.indexOf(v) === i),
    moods: energy >= 0.72 ? ['Energetic', 'Neon Night'] : energy <= 0.42 ? ['Dreamy', 'Meditative'] : ['Nostalgic Night', 'Urban Groove'],
    era,
    bpmFeel: `${bpm} BPM`,
    bpm,
    camelotKey,
    energy,
    visualAffinities: [],
    animeDNAHints: [],
    culturalStory: `Khám phá trực tiếp từ Apple iTunes JP theo từ khóa "${clean}" (${genre} · ${year}).`,
    songMeaning: null,
    isInstrumental: false,
    lyrics: null,
    lyricsSource: null,
    previewUrl: r.previewUrl,
    streamUrl: `/api/musubi/oto/stream?url=${encodeURIComponent(r.previewUrl)}`,
    artworkUrl,
    appleMusicUrl: r.trackViewUrl,
    youtubeId: null,
    youtubeEmbedUrl: null,
    spotifySearchUrl: `https://open.spotify.com/search/${q}`,
    youtubeMusicUrl: `https://music.youtube.com/search?q=${q}`,
    matchScore: 82,
    matchedSignals: [genre, era],
    explanation: `Mở rộng trực tiếp từ iTunes JP ("${clean}") — sẵn sàng nối chuyển mượt ở ${bpm} BPM (Key ${camelotKey}).`,
   });
  }
  return out;
 } catch {
  return [];
 } finally {
  clearTimeout(timer);
 }
}

interface OtoSceneSpec {
 query: string;
 genres: string[];
 moods: string[];
 visualAffinities: string[];
 animeDNAHints: string[];
 bpmBase: number;
 energy: number;
 instrumental?: boolean;
}

const OTO_SCENE_QUERIES: OtoSceneSpec[] = [
 // City Pop & 80s Boogie
 { query: 'Mariya Takeuchi', genres: ['City Pop', 'Disco Funk'], moods: ['Retro Glamour', 'Nostalgic Night'], visualAffinities: ['style_retro_cel', 'era_1980s', 'tone_neon'], animeDNAHints: ['Romance', 'Drama', 'Slice of Life'], bpmBase: 106, energy: 0.66 },
 { query: 'Tatsuro Yamashita', genres: ['City Pop', 'Jazz Funk'], moods: ['Sunlit', 'Coastal Breeze', 'Retro Glamour'], visualAffinities: ['style_retro_cel', 'era_1980s', 'lighting_bright_airy'], animeDNAHints: ['Romance', 'Adventure', 'Slice of Life'], bpmBase: 116, energy: 0.74 },
 { query: 'Anri', genres: ['City Pop', 'Boogie'], moods: ['Coastal Breeze', 'Sunlit', 'Nostalgic Night'], visualAffinities: ['style_retro_cel', 'era_1980s', 'palette_pastel'], animeDNAHints: ['Slice of Life', 'Romance', 'School'], bpmBase: 114, energy: 0.7 },
 { query: 'Toshiki Kadomatsu', genres: ['City Pop', 'Boogie'], moods: ['Retro Glamour', 'Urban Groove', 'Neon Night'], visualAffinities: ['style_retro_cel', 'era_1980s', 'tone_neon'], animeDNAHints: ['Romance', 'Adult Cast', 'Action'], bpmBase: 118, energy: 0.76 },
 { query: 'Taeko Onuki', genres: ['City Pop', 'Art Pop'], moods: ['Nostalgic Night', 'Velvet', 'Melancholic'], visualAffinities: ['style_retro_cel', 'era_1970s', 'tone_warm'], animeDNAHints: ['Drama', 'Romance', 'Mystery'], bpmBase: 98, energy: 0.48 },
 { query: 'Meiko Nakahara', genres: ['City Pop', 'Disco Funk'], moods: ['Euphoric', 'Retro Glamour'], visualAffinities: ['style_retro_cel', 'era_1980s', 'palette_vibrant'], animeDNAHints: ['Romance', 'Comedy', 'Music'], bpmBase: 122, energy: 0.8 },
 // Japanese Jazz Fusion & Jazz
 { query: 'Casiopea', genres: ['Jazz Fusion', 'City Pop'], moods: ['Sunlit', 'Euphoric', 'Coastal Breeze'], visualAffinities: ['style_retro_cel', 'lighting_bright_airy'], animeDNAHints: ['Adventure', 'Sports', 'Racing'], bpmBase: 126, energy: 0.82, instrumental: true },
 { query: 'Masayoshi Takanaka', genres: ['Jazz Fusion', 'Tropical Funk'], moods: ['Coastal Breeze', 'Sunlit', 'Playful'], visualAffinities: ['lighting_bright_airy', 'palette_vibrant'], animeDNAHints: ['Adventure', 'Comedy', 'Slice of Life'], bpmBase: 124, energy: 0.78, instrumental: true },
 { query: 'T-SQUARE', genres: ['Jazz Fusion', 'City Pop'], moods: ['Sunlit', 'Energetic'], visualAffinities: ['style_retro_cel', 'palette_vibrant'], animeDNAHints: ['Sports', 'Racing', 'Adventure'], bpmBase: 130, energy: 0.84, instrumental: true },
 // Shibuya-kei, Acid Jazz & Neo-Soul
 { query: 'Lamp', genres: ['Shibuya-kei', 'Bossa Nova Pop'], moods: ['Dreamy', 'Nostalgic Night', 'Velvet'], visualAffinities: ['style_painterly_watercolor', 'palette_pastel'], animeDNAHints: ['Romance', 'Slice of Life', 'Iyashikei'], bpmBase: 94, energy: 0.4 },
 { query: 'KIRINJI', genres: ['Shibuya-kei', 'City Pop'], moods: ['Melancholic', 'Nostalgic Night', 'Dreamy'], visualAffinities: ['style_warm_nostalgic', 'lighting_dark_noir'], animeDNAHints: ['Drama', 'Romance', 'Sci-Fi'], bpmBase: 98, energy: 0.48 },
 { query: 'Cornelius', genres: ['Shibuya-kei', 'Avant-Garde Synth'], moods: ['Playful', 'Surreal', 'Futuristic'], visualAffinities: ['style_avant_garde', 'palette_vibrant'], animeDNAHints: ['Sci-Fi', 'Comedy', 'Avant Garde'], bpmBase: 120, energy: 0.72 },
 { query: 'Tokyo Jihen', genres: ['Acid Jazz Rock', 'J-Rock'], moods: ['Noir Chic', 'Dramatic', 'Energetic'], visualAffinities: ['lighting_dark_noir', 'style_gothic_dark'], animeDNAHints: ['Drama', 'Mystery', 'Psychological'], bpmBase: 136, energy: 0.84 },
 { query: 'Sheena Ringo', genres: ['Acid Jazz Rock', 'Art Pop'], moods: ['Noir Chic', 'Dramatic', 'Velvet'], visualAffinities: ['style_gothic_dark', 'lighting_dark_noir'], animeDNAHints: ['Mystery', 'Psychological', 'Drama'], bpmBase: 112, energy: 0.72 },
 { query: 'Suchmos', genres: ['Acid Jazz', 'Neo-Soul'], moods: ['Urban Groove', 'Noir Chic', 'Neon Night'], visualAffinities: ['lighting_dark_noir', 'style_modern_glossy'], animeDNAHints: ['Adult Cast', 'Music', 'Slice of Life'], bpmBase: 112, energy: 0.72 },
 { query: 'SIRUP', genres: ['Neo-Soul', 'J-R&B'], moods: ['Velvet', 'Urban Groove', 'Nostalgic Night'], visualAffinities: ['style_modern_glossy', 'tone_warm'], animeDNAHints: ['Romance', 'Adult Cast', 'Slice of Life'], bpmBase: 100, energy: 0.58 },
 // Lo-Fi Jazz-Hop & Ambient / Classical
 { query: 'Nujabes', genres: ['Lo-Fi Jazz-Hop', 'Instrumental Hip-Hop'], moods: ['Meditative', 'Warm Nostalgic', 'Rainy Chill'], visualAffinities: ['style_warm_nostalgic', 'style_painterly_watercolor'], animeDNAHints: ['Samurai', 'Historical', 'Iyashikei'], bpmBase: 90, energy: 0.4, instrumental: true },
 { query: 'Uyama Hiroto', genres: ['Lo-Fi Jazz-Hop', 'Nu-Jazz'], moods: ['Warm Nostalgic', 'Meditative', 'Dreamy'], visualAffinities: ['style_painterly_watercolor', 'style_warm_nostalgic'], animeDNAHints: ['Iyashikei', 'Slice of Life', 'Drama'], bpmBase: 88, energy: 0.38, instrumental: true },
 { query: 'DJ Okawari', genres: ['Lo-Fi Jazz-Hop', 'Piano Hip-Hop'], moods: ['Warm Nostalgic', 'Dreamy', 'Bittersweet'], visualAffinities: ['style_painterly_watercolor', 'palette_pastel'], animeDNAHints: ['Drama', 'Romance', 'Iyashikei'], bpmBase: 96, energy: 0.46, instrumental: true },
 { query: 'Ryuichi Sakamoto', genres: ['Modern Classical', 'Ambient Piano'], moods: ['Melancholic', 'Meditative', 'Dramatic'], visualAffinities: ['style_painterly_watercolor', 'lighting_dark_noir'], animeDNAHints: ['Drama', 'Historical', 'Psychological'], bpmBase: 76, energy: 0.26, instrumental: true },
 { query: 'Joe Hisaishi', genres: ['Modern Classical', 'Piano Orchestral'], moods: ['Warm Nostalgic', 'Sunlit', 'Dreamy'], visualAffinities: ['style_painterly_watercolor', 'lighting_bright_airy'], animeDNAHints: ['Fantasy', 'Adventure', 'Iyashikei'], bpmBase: 96, energy: 0.44, instrumental: true },
 { query: 'Hiroshi Yoshimura', genres: ['Kankyo Ongaku', 'Ambient'], moods: ['Meditative', 'Dreamy', 'Rainy Chill'], visualAffinities: ['style_painterly_watercolor', 'palette_pastel'], animeDNAHints: ['Iyashikei', 'Sci-Fi', 'Slice of Life'], bpmBase: 72, energy: 0.18, instrumental: true },
 // Shoegaze, Dream Pop & Math/Post-Rock
 { query: 'Fishmans', genres: ['Dream Pop', 'Dub Pop'], moods: ['Dreamy', 'Nostalgic Night', 'Meditative'], visualAffinities: ['lighting_dark_noir', 'style_warm_nostalgic'], animeDNAHints: ['Slice of Life', 'Psychological', 'Iyashikei'], bpmBase: 84, energy: 0.42 },
 { query: 'Kinoko Teikoku', genres: ['Shoegaze', 'Post-Rock'], moods: ['Melancholic', 'Cathartic', 'Noir Chic'], visualAffinities: ['style_gothic_dark', 'lighting_dark_noir'], animeDNAHints: ['Drama', 'Psychological', 'Coming of Age'], bpmBase: 116, energy: 0.68 },
 { query: 'Hitsujibungaku', genres: ['Indie Rock', 'Shoegaze'], moods: ['Cathartic', 'Bittersweet', 'Neon Night'], visualAffinities: ['style_modern_glossy', 'lighting_dark_noir'], animeDNAHints: ['Drama', 'Coming of Age', 'Action'], bpmBase: 122, energy: 0.72 },
 { query: 'toe', genres: ['Math Rock', 'Post-Rock'], moods: ['Cathartic', 'Warm Nostalgic', 'Melancholic'], visualAffinities: ['style_warm_nostalgic', 'style_painterly_watercolor'], animeDNAHints: ['Drama', 'Coming of Age', 'Music'], bpmBase: 124, energy: 0.72, instrumental: true },
 { query: 'LITE', genres: ['Math Rock', 'Post-Rock'], moods: ['Energetic', 'Futuristic', 'Cathartic'], visualAffinities: ['style_modern_glossy', 'tone_neon'], animeDNAHints: ['Action', 'Sports', 'Sci-Fi'], bpmBase: 138, energy: 0.85, instrumental: true },
 // Electronic, Technopop, House & Wagakki
 { query: 'Yellow Magic Orchestra', genres: ['Technopop', 'Electronic'], moods: ['Futuristic', 'Energetic', 'Playful'], visualAffinities: ['style_cyberpunk_neon', 'tone_neon'], animeDNAHints: ['Sci-Fi', 'Mecha', 'Cyberpunk'], bpmBase: 132, energy: 0.82 },
 { query: 'Mondo Grosso', genres: ['Electronic House', 'Acid Jazz'], moods: ['Neon Night', 'Noir Chic', 'Futuristic'], visualAffinities: ['style_cyberpunk_neon', 'lighting_dark_noir'], animeDNAHints: ['Cyberpunk', 'Sci-Fi', 'Mystery'], bpmBase: 122, energy: 0.76 },
 { query: 'Perfume', genres: ['Technopop', 'Electro Pop'], moods: ['Futuristic', 'Euphoric', 'Neon Night'], visualAffinities: ['style_moe_vibrant', 'tone_neon'], animeDNAHints: ['Sci-Fi', 'Music', 'Idols (Female)'], bpmBase: 128, energy: 0.84 },
 { query: 'WagakkiBand', genres: ['Wagakki Rock', 'J-Rock'], moods: ['Traditional', 'Epic', 'Energetic'], visualAffinities: ['dynamic_action', 'palette_vibrant'], animeDNAHints: ['Samurai', 'Historical', 'Action', 'Fantasy'], bpmBase: 146, energy: 0.9 },
 // Modern J-Pop, J-Rock & Art-Pop
 { query: 'Fujii Kaze', genres: ['J-Pop Soul', 'Neo-Kayokyoku'], moods: ['Velvet', 'Dramatic', 'Sunlit'], visualAffinities: ['style_modern_glossy', 'tone_warm'], animeDNAHints: ['Romance', 'Drama', 'Slice of Life'], bpmBase: 104, energy: 0.64 },
 { query: 'Vaundy', genres: ['Indie Rock', 'J-Pop'], moods: ['Urban Groove', 'Nostalgic Night', 'Bittersweet'], visualAffinities: ['style_modern_glossy', 'tone_warm'], animeDNAHints: ['Romance', 'Coming of Age', 'Action'], bpmBase: 126, energy: 0.74 },
 { query: 'ZUTOMAYO', genres: ['J-Rock', 'Electro Funk'], moods: ['Energetic', 'Neon Night', 'Cathartic'], visualAffinities: ['style_cyberpunk_neon', 'style_moe_vibrant'], animeDNAHints: ['Action', 'Drama', 'Psychological'], bpmBase: 136, energy: 0.86 },
 { query: 'Yorushika', genres: ['J-Rock', 'Indie Pop'], moods: ['Sunlit', 'Warm Nostalgic', 'Bittersweet'], visualAffinities: ['lighting_bright_airy', 'style_warm_nostalgic'], animeDNAHints: ['Coming of Age', 'Romance', 'School'], bpmBase: 142, energy: 0.78 },
 { query: 'King Gnu', genres: ['Tokyo New Mixture', 'Acid Jazz Rock'], moods: ['Dramatic', 'Noir Chic', 'Melancholic'], visualAffinities: ['lighting_dark_noir', 'style_gothic_dark'], animeDNAHints: ['Mystery', 'Drama', 'Thriller'], bpmBase: 112, energy: 0.76 },
];

const CAMELOT_WHEEL = ['1A', '2A', '3A', '4A', '5A', '6A', '7A', '8A', '9A', '10A', '11A', '12A', '1B', '2B', '3B', '4B', '5B', '6B', '7B', '8B', '9B', '10B', '11B', '12B'];

/** Fetch a large, multi-genre Japanese music catalog from iTunes JP Search API across 36 scenes/artists. */
export async function fetchDiverseJapaneseMusicCatalog(options?: {
 limitPerScene?: number;
 timeoutMs?: number;
 targetGenresFilter?: string[];
}): Promise<SeedTrack[]> {
 const limitPerScene = Math.min(50, Math.max(8, options?.limitPerScene ?? 35));
 const timeoutMs = options?.timeoutMs ?? 25000;

 let scenes = OTO_SCENE_QUERIES;
 if (options?.targetGenresFilter && options.targetGenresFilter.length > 0) {
  const filterSet = new Set(options.targetGenresFilter.map(g => g.toLowerCase()));
  const matched = OTO_SCENE_QUERIES.filter(s => s.genres.some(g => filterSet.has(g.toLowerCase())));
  if (matched.length >= 4) scenes = matched.slice(0, 10);
 }

 const ctrl = new AbortController();
 const timer = setTimeout(() => ctrl.abort(), timeoutMs);
 const byKey = new Map<string, SeedTrack>();

 try {
  for (let i = 0; i < scenes.length; i += 4) {
   const batch = scenes.slice(i, i + 4);
   const settled = await Promise.allSettled(
    batch.map(async spec => {
     const url = `https://itunes.apple.com/search?term=${encodeURIComponent(spec.query)}&country=JP&media=music&entity=song&limit=${limitPerScene}`;
     const res = await fetch(url, { signal: ctrl.signal });
     if (!res.ok) return [];
     const json = await res.json() as { results?: any[] };
     return (json?.results ?? []).map(r => ({ r, spec }));
    })
   );

   for (const res of settled) {
    if (res.status !== 'fulfilled') continue;
    for (const { r, spec } of res.value) {
     if (!r?.trackId || !r?.trackName || !r?.artistName || !r?.previewUrl) continue;
     // Skip karaoke / off-vocal duplicates unless the track itself is instrumental
     if (/off[\s-]*vocal|karaoke|instrumental\s+ver/i.test(String(r.trackName))) continue;
     const dedup = `${String(r.artistName).toLowerCase()}::${String(r.trackName).toLowerCase()}`;
     if (byKey.has(dedup)) continue;

     const year = r.releaseDate && /^\d{4}/.test(r.releaseDate) ? Number(r.releaseDate.slice(0, 4)) : 2020;
     const era = year < 1980 ? '1970s' : year < 1990 ? '1980s' : year < 2000 ? '1990s' : year < 2010 ? '2000s' : year < 2020 ? '2010s' : '2020s';
     const trackNum = Number(r.trackId);
     const bpmJitter = (trackNum % 15) - 7; // ±7 BPM natural variation around scene baseline
     const bpm = Math.max(66, Math.min(182, spec.bpmBase + bpmJitter));
     const camelotKey = CAMELOT_WHEEL[trackNum % CAMELOT_WHEEL.length];
     const artworkUrl = r.artworkUrl100 ? String(r.artworkUrl100).replace('100x100bb', '600x600bb') : '';
     const genres = [...new Set([...spec.genres, r.primaryGenreName ? String(r.primaryGenreName) : ''].filter(Boolean))].slice(0, 3);

     byKey.set(dedup, {
      id: `oto-itunes-${trackNum}`,
      title: String(r.trackName),
      artist: String(r.artistName),
      album: String(r.collectionName || 'Single'),
      year,
      itunesQuery: `${r.artistName} ${r.trackName}`,
      isInstrumental: Boolean(spec.instrumental),
      musicGenres: genres,
      moods: spec.moods,
      era,
      bpmFeel: `${bpm} BPM`,
      camelotKey,
      energy: spec.energy,
      visualAffinities: spec.visualAffinities,
      animeDNAHints: spec.animeDNAHints,
      culturalStory: `Tác phẩm ${genres[0]} (${year}) trong hệ sinh thái ${spec.query} của âm nhạc Nhật Bản.`,
      songMeaning: null,
      previewUrl: String(r.previewUrl),
      artworkUrl,
      appleMusicUrl: r.trackViewUrl ? String(r.trackViewUrl) : undefined,
     });
    }
   }
  }
  return [...byKey.values()];
 } catch {
  return [...byKey.values()];
 } finally {
  clearTimeout(timer);
 }
}

export async function upsertOtoTracks(db: pg.Pool, tracks: SeedTrack[]): Promise<number> {
 if (tracks.length === 0) return 0;
 let count = 0;
 for (const t of tracks) {
  const bpm = parseBpmFromFeel(t.bpmFeel);
  await db.query(
   `INSERT INTO oto_tracks(
     id, title, artist, album, year, music_genres, moods, era, bpm_feel, bpm, camelot_key, energy,
     visual_affinities, anime_dna_hints, cultural_story, song_meaning, is_instrumental,
     preview_url, artwork_url, apple_music_url, source, updated_at
   ) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,'itunes-jp',NOW())
   ON CONFLICT (id) DO UPDATE SET
     title=EXCLUDED.title,
     artist=EXCLUDED.artist,
     album=EXCLUDED.album,
     year=EXCLUDED.year,
     music_genres=EXCLUDED.music_genres,
     moods=EXCLUDED.moods,
     era=EXCLUDED.era,
     bpm_feel=EXCLUDED.bpm_feel,
     bpm=EXCLUDED.bpm,
     camelot_key=EXCLUDED.camelot_key,
     energy=EXCLUDED.energy,
     preview_url=COALESCE(NULLIF(EXCLUDED.preview_url, ''), oto_tracks.preview_url),
     artwork_url=COALESCE(NULLIF(EXCLUDED.artwork_url, ''), oto_tracks.artwork_url),
     apple_music_url=COALESCE(EXCLUDED.apple_music_url, oto_tracks.apple_music_url),
     updated_at=NOW()`,
   [
    t.id, t.title, t.artist, t.album, t.year, t.musicGenres, t.moods, t.era, t.bpmFeel, bpm,
    t.camelotKey ?? '8A', t.energy ?? 0.6, t.visualAffinities, t.animeDNAHints,
    t.culturalStory, t.songMeaning, Boolean(t.isInstrumental),
    t.previewUrl ?? null, t.artworkUrl ?? '', t.appleMusicUrl ?? null,
   ]
  );
  count++;
 }
 return count;
}

export async function loadOtoTracksFromDb(db: pg.Pool): Promise<SeedTrack[]> {
 const r = await db.query(
  `SELECT id, title, artist, album, year, music_genres, moods, era, bpm_feel, bpm, camelot_key, energy,
          visual_affinities, anime_dna_hints, cultural_story, song_meaning, is_instrumental,
          preview_url, artwork_url, apple_music_url
   FROM oto_tracks
   ORDER BY year DESC, id ASC
   LIMIT 1200`
 );
 return r.rows.map((x: any) => ({
  id: String(x.id),
  title: String(x.title || ''),
  artist: String(x.artist || ''),
  album: String(x.album || ''),
  year: Number(x.year || 2020),
  itunesQuery: `${x.artist} ${x.title}`,
  isInstrumental: Boolean(x.is_instrumental),
  musicGenres: Array.isArray(x.music_genres) ? x.music_genres.map(String) : [],
  moods: Array.isArray(x.moods) ? x.moods.map(String) : [],
  era: String(x.era || '2020s'),
  bpmFeel: String(x.bpm_feel || `${Number(x.bpm || 112)} BPM`),
  camelotKey: String(x.camelot_key || '8A'),
  energy: Number(x.energy ?? 0.6),
  visualAffinities: Array.isArray(x.visual_affinities) ? x.visual_affinities.map(String) : [],
  animeDNAHints: Array.isArray(x.anime_dna_hints) ? x.anime_dna_hints.map(String) : [],
  culturalStory: String(x.cultural_story || ''),
  songMeaning: x.song_meaning ? String(x.song_meaning) : null,
  previewUrl: x.preview_url ? String(x.preview_url) : null,
  artworkUrl: x.artwork_url ? String(x.artwork_url) : '',
  appleMusicUrl: x.apple_music_url ? String(x.apple_music_url) : undefined,
  fromDb: true,
 }));
}

const previewCache = new Map<string, { previewUrl: string | null; artworkUrl: string; appleMusicUrl?: string }>();
const youtubeCache = new Map<string, string | null>();
const lyricsCache = new Map<string, { lyrics: string | null; source: string | null }>();

export interface OtoLyricsResult {
 id: string;
 title: string;
 artist: string;
 isInstrumental: boolean;
 lyrics: string | null;
 lyricsSource: string | null;
 songMeaning: string | null;
}

/** Fetch song lyrics on-demand via LRCLIB public API (no key, single attempt, cached). */
export async function fetchOtoTrackLyrics(trackId: string, db?: pg.Pool | null): Promise<OtoLyricsResult | null> {
 let seed: SeedTrack | undefined = OTO_CATALOG.find(x => x.id === trackId);
 if (!seed && db) {
  try {
   const r = await db.query(
    'SELECT id, title, artist, is_instrumental, song_meaning FROM oto_tracks WHERE id = $1',
    [trackId]
   );
   if (r.rowCount) {
    const x = r.rows[0];
    seed = {
     id: String(x.id),
     title: String(x.title),
     artist: String(x.artist),
     album: '',
     year: 2020,
     itunesQuery: `${x.artist} ${x.title}`,
     isInstrumental: Boolean(x.is_instrumental),
     musicGenres: [],
     moods: [],
     era: '2020s',
     bpmFeel: '112 BPM',
     visualAffinities: [],
     animeDNAHints: [],
     culturalStory: '',
     songMeaning: x.song_meaning ? String(x.song_meaning) : null,
    };
   }
  } catch {}
 }
 if (!seed) return null;
 if (seed.isInstrumental) {
  return {
   id: seed.id,
   title: seed.title,
   artist: seed.artist,
   isInstrumental: true,
   lyrics: null,
   lyricsSource: 'Instrumental',
   songMeaning: seed.songMeaning,
  };
 }
 const cached = lyricsCache.get(seed.id);
 if (cached) {
  return {
   id: seed.id,
   title: seed.title,
   artist: seed.artist,
   isInstrumental: false,
   lyrics: cached.lyrics,
   lyricsSource: cached.source,
   songMeaning: seed.songMeaning,
  };
 }

 const trackName = seed.lyricsQuery?.trackName ?? seed.title.replace(/\s*\([^)]*\)\s*/g, '').trim();
 const artistName = seed.lyricsQuery?.artistName ?? seed.artist.replace(/\s*\([^)]*\)\s*/g, '').trim();
 const ctrl = new AbortController();
 const timer = setTimeout(() => ctrl.abort(), 3200);
 try {
  const params = new URLSearchParams({ track_name: trackName, artist_name: artistName });
  const res = await fetch(`https://lrclib.net/api/search?${params.toString()}`, {
   signal: ctrl.signal,
   headers: { 'User-Agent': 'AniMatch-Musubi/1.0 (OtoMatch)' },
  });
  if (res.ok) {
   const rows = await res.json() as Array<{ plainLyrics?: string | null; syncedLyrics?: string | null; instrumental?: boolean }>;
   const hit = Array.isArray(rows) ? rows.find(r => typeof r?.plainLyrics === 'string' && r.plainLyrics.trim().length > 20) : undefined;
   if (hit?.plainLyrics) {
    const clean = hit.plainLyrics.trim();
    lyricsCache.set(seed.id, { lyrics: clean, source: 'LRCLIB' });
    return {
     id: seed.id,
     title: seed.title,
     artist: seed.artist,
     isInstrumental: false,
     lyrics: clean,
     lyricsSource: 'LRCLIB',
     songMeaning: seed.songMeaning,
    };
   }
  }
 } catch {
  // Single attempt only; gracefully fall back without retrying
 } finally {
  clearTimeout(timer);
 }

 lyricsCache.set(seed.id, { lyrics: null, source: null });
 return {
  id: seed.id,
  title: seed.title,
  artist: seed.artist,
  isInstrumental: false,
  lyrics: null,
  lyricsSource: null,
  songMeaning: seed.songMeaning,
 };
}

/** Resolve real YouTube videoId via YouTube search HTML (no API key required, cached). */
async function resolveYoutubeIds(tracks: SeedTrack[]): Promise<void> {
 const pending = tracks.filter(t => !youtubeCache.has(t.id)).slice(0, 8);
 if (!pending.length) return;
 await Promise.allSettled(
  pending.map(async t => {
   const ctrl = new AbortController();
   const timer = setTimeout(() => ctrl.abort(), 2800);
   try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${t.artist} ${t.title} official`)}`;
    const res = await fetch(url, {
     signal: ctrl.signal,
     headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    });
    if (!res.ok) return;
    const html = await res.text();
    const match = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
    if (match?.[1]) youtubeCache.set(t.id, match[1]);
   } catch {
    // Non-fatal: iTunes 30s preview and search links remain available
   } finally {
    clearTimeout(timer);
   }
  }),
 );
}

export async function buildOtoBridge(input: {
 db?: pg.Pool | null;
 topGenres: string[];
 topThemes: string[];
 topVisual: string[];
 feedback: DomainFeedbackRow[];
}): Promise<OtoBridgeResponse> {
 const { targetMoods, targetMusicGenres } = mapAnimeDnaToMusicVibe(input.topGenres, input.topThemes, input.topVisual);

 // Load expanded real Japanese tracks from PostgreSQL `oto_tracks` and merge with 66 hand-curated tracks
 let dbTracks: SeedTrack[] = [];
 if (input.db) {
  try {
   dbTracks = await loadOtoTracksFromDb(input.db);
   if (dbTracks.length < 80) {
    const expanded = await fetchDiverseJapaneseMusicCatalog({
     limitPerScene: 20,
     timeoutMs: 9000,
     targetGenresFilter: targetMusicGenres,
    });
    if (expanded.length > 0) {
     await upsertOtoTracks(input.db, expanded).catch(() => {});
     dbTracks = await loadOtoTracksFromDb(input.db);
    }
   }
  } catch {
   dbTracks = [];
  }
 }

 const mergedPool: SeedTrack[] = [];
 const seenIds = new Set<string>();
 const seenTitleArtist = new Set<string>();
 for (const t of OTO_CATALOG) {
  seenIds.add(t.id);
  seenTitleArtist.add(`${t.artist.toLowerCase()}::${t.title.toLowerCase()}`);
  mergedPool.push(t);
 }
 for (const t of dbTracks) {
  const ta = `${t.artist.toLowerCase()}::${t.title.toLowerCase()}`;
  if (seenIds.has(t.id) || seenTitleArtist.has(ta)) continue;
  seenIds.add(t.id);
  seenTitleArtist.add(ta);
  if (t.previewUrl) {
   previewCache.set(t.id, {
    previewUrl: t.previewUrl,
    artworkUrl: t.artworkUrl ?? '',
    appleMusicUrl: t.appleMusicUrl,
   });
  }
  mergedPool.push(t);
 }
 const seedById = new Map(mergedPool.map(t => [t.id, t]));

 // Live feedback state
 const latest = new Map<string, DomainFeedbackRow>();
 for (const f of input.feedback) {
  latest.delete(f.itemId);
  latest.set(f.itemId, f);
 }
 const gW = new Map<string, number>();
 const mW = new Map<string, number>();
 const eW = new Map<string, number>();
 const gC = new Map<string, number>();
 const mC = new Map<string, number>();
 const eC = new Map<string, number>();
 const bump = (map: Map<string, number>, cnt: Map<string, number>, k: string, v: number) => {
  map.set(k, (map.get(k) ?? 0) + v);
  if (v > 0) cnt.set(k, (cnt.get(k) ?? 0) + 1);
 };

 let wants = 0, passes = 0, listened = 0;
 const saved: OtoBridgeResponse['saved'] = [];
 for (const fb of latest.values()) {
  if (fb.action === 'want') wants++;
  else if (fb.action === 'pass') passes++;
  else listened++;
  const delta = fb.action === 'want' ? 1.3 : fb.action === 'listened' ? 0.6 : -0.9;
  const seed = seedById.get(fb.itemId);
  if (seed) {
   for (const g of seed.musicGenres) bump(gW, gC, g, delta);
   for (const m of seed.moods) bump(mW, mC, m, delta);
   bump(eW, eC, seed.era, delta * 0.8);
  }
  if (fb.action === 'want' || fb.action === 'listened') {
   saved.unshift({ id: fb.itemId, action: fb.action as OtoAction, title: fb.title, artist: fb.meta?.artist || seed?.artist || '', musicGenres: seed?.musicGenres || fb.tags });
  }
 }

 const visualSet = new Set(input.topVisual.map(s => s.toLowerCase()));
 const animeTagSet = new Set([...input.topGenres, ...input.topThemes].map(s => s.toLowerCase()));
 const targetMoodSet = new Set(targetMoods.map(s => s.toLowerCase()));
 const targetGenreSet = new Set(targetMusicGenres.map(s => s.toLowerCase()));

 // Score every track in the merged catalog by Vibe-to-Sound affinity + live Oto feedback
 const scoredRaw = mergedPool.map(t => {
  const visHits = t.visualAffinities.filter(v => visualSet.has(v.toLowerCase()));
  const dnaHits = t.animeDNAHints.filter(d => animeTagSet.has(d.toLowerCase()));
  const moodHits = t.moods.filter(m => targetMoodSet.has(m.toLowerCase()));
  const genreHits = t.musicGenres.filter(g => targetGenreSet.has(g.toLowerCase()));

  const visScore = Math.min(1, visHits.length / 2);
  const dnaScore = Math.min(1, dnaHits.length / 2.5);
  const vibeScore = Math.min(1, (moodHits.length + genreHits.length) / 3);
  const fbDelta =
   (t.musicGenres.reduce((s, g) => s + (gW.get(g) ?? 0), 0) * 0.08) +
   (t.moods.reduce((s, m) => s + (mW.get(m) ?? 0), 0) * 0.07) +
   ((eW.get(t.era) ?? 0) * 0.05);

  const matchScore = Math.max(60, Math.min(99, Math.round((0.36 * vibeScore + 0.34 * dnaScore + 0.30 * visScore + fbDelta) * 100)));
  const matchedSignals = [
   ...visHits.map(formatVisualStyleTag),
   ...dnaHits,
   ...moodHits,
  ].filter((v, i, a) => a.indexOf(v) === i).slice(0, 5);

  const explanation = matchedSignals.length
   ? `Vibe-to-Sound Bridge: từ gu ${matchedSignals.slice(0, 3).join(' · ')} của bạn sang chất ${t.musicGenres[0]} (${t.moods.slice(0, 2).join(' / ')}).`
   : `Gợi ý âm nhạc Nhật Bản (${t.musicGenres.join(' · ')}) đồng điệu với không khí Anime của bạn.`;

  return { seed: t, matchScore, matchedSignals, explanation };
 }).sort((a, b) => b.matchScore - a.matchScore);

 // Enrich top 18 highest-scored hand-curated tracks not yet in previewCache immediately, warm remaining curated tracks in background
 const uncachedRanked = scoredRaw.filter(x => !x.seed.fromDb && !previewCache.has(x.seed.id)).map(x => x.seed);
 const immediateNeed = uncachedRanked.slice(0, 18);
 const deferredNeed = uncachedRanked.slice(18);
 const topSeedSlice = scoredRaw.slice(0, 8).map(x => x.seed);
 await Promise.all([
  (async () => {
   for (let i = 0; i < immediateNeed.length; i += 6) {
    const batch = immediateNeed.slice(i, i + 6);
    const fetched = await enrichWithItunesPreview(batch);
    for (const [id, info] of fetched) previewCache.set(id, info);
   }
  })(),
  resolveYoutubeIds(topSeedSlice),
 ]);
 if (deferredNeed.length > 0 && immediateNeed.some(s => previewCache.has(s.id))) {
  warmRemainingPreviewsInBackground(deferredNeed);
 }

 const allTracks: OtoTrack[] = scoredRaw.map(({ seed, matchScore, matchedSignals, explanation }) => {
  const pv = previewCache.get(seed.id);
  const ytId = youtubeCache.get(seed.id) ?? null;
  const lyr = lyricsCache.get(seed.id);
  const q = encodeURIComponent(`${seed.artist} ${seed.title}`);
  const harmonic = seed.camelotKey && seed.energy !== undefined
   ? { camelotKey: seed.camelotKey, energy: seed.energy }
   : (TRACK_HARMONIC_META[seed.id] ?? { camelotKey: '8A', energy: 0.58 });
  const bpm = parseBpmFromFeel(seed.bpmFeel);
  const previewUrl = pv?.previewUrl ?? null;
  return {
   id: seed.id,
   title: seed.title,
   artist: seed.artist,
   album: seed.album,
   year: seed.year,
   musicGenres: seed.musicGenres,
   moods: seed.moods,
   era: seed.era,
   bpmFeel: seed.bpmFeel,
   bpm,
   camelotKey: harmonic.camelotKey,
   energy: harmonic.energy,
   visualAffinities: seed.visualAffinities,
   animeDNAHints: seed.animeDNAHints,
   culturalStory: seed.culturalStory,
   songMeaning: seed.songMeaning,
   isInstrumental: Boolean(seed.isInstrumental),
   lyrics: lyr?.lyrics ?? null,
   lyricsSource: seed.isInstrumental ? 'Instrumental' : (lyr?.source ?? null),
   previewUrl,
   streamUrl: previewUrl ? `/api/musubi/oto/stream?url=${encodeURIComponent(previewUrl)}` : null,
   artworkUrl: pv?.artworkUrl ?? '',
   appleMusicUrl: pv?.appleMusicUrl,
   youtubeId: ytId,
   youtubeEmbedUrl: ytId ? `https://www.youtube.com/embed/${ytId}?rel=0` : null,
   spotifySearchUrl: `https://open.spotify.com/search/${q}`,
   youtubeMusicUrl: `https://music.youtube.com/search?q=${q}`,
   matchScore,
   matchedSignals,
   explanation,
  };
 });

 const deck = allTracks.filter(t => !latest.has(t.id));
 const toAxes = (m: Map<string, number>, c: Map<string, number>, limit: number): YomiRadarAxis[] =>
  [...m.entries()].filter(([, v]) => v > 0.05).map(([name, score]) => ({ name, score: Number(score.toFixed(2)), count: c.get(name) ?? 0 })).sort((a, b) => b.score - a.score).slice(0, limit);

 const hasAnyPreview = allTracks.some(t => Boolean(t.previewUrl));
 const genrePool = new Set<string>();
 for (const t of allTracks) for (const g of t.musicGenres) genrePool.add(g);
 return {
  source: dbTracks.length > 0 ? 'postgres+itunes' : (hasAnyPreview ? 'itunes+vibe' : 'vibe-catalog'),
  catalogStats: {
   totalCount: allTracks.length,
   withPreviewCount: allTracks.filter(t => Boolean(t.previewUrl)).length,
   genreCount: genrePool.size,
  },
  dna: {
   topGenres: input.topGenres.slice(0, 6),
   topThemes: input.topThemes.slice(0, 6),
   topVisual: input.topVisual.slice(0, 5),
   targetMoods,
   targetMusicGenres,
  },
  feedbackStats: { wants, passes, listened, total: input.feedback.length },
  radar: {
   genres: toAxes(gW, gC, 8),
   moods: toAxes(mW, mC, 8),
   eras: toAxes(eW, eC, 6),
  },
  deck,
  allTracks,
  saved,
 };
}
