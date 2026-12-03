import { formatVisualStyleTag, type OtoAction, type OtoBridgeResponse, type OtoTrack, type YomiRadarAxis } from '@animatch/shared';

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
 visualAffinities: string[];
 animeDNAHints: string[];
 culturalStory: string;
 songMeaning: string;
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
  tracks.slice(0, 10).map(async t => {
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
export async function fetchOtoTrackLyrics(trackId: string): Promise<OtoLyricsResult | null> {
 const seed = OTO_CATALOG.find(x => x.id === trackId);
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
 topGenres: string[];
 topThemes: string[];
 topVisual: string[];
 feedback: DomainFeedbackRow[];
}): Promise<OtoBridgeResponse> {
 const { targetMoods, targetMusicGenres } = mapAnimeDnaToMusicVibe(input.topGenres, input.topThemes, input.topVisual);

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
  const seed = OTO_CATALOG.find(x => x.id === fb.itemId);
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

 // Score every track by Vibe-to-Sound affinity + live Oto feedback
 const scoredRaw = OTO_CATALOG.map(t => {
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

 // Enrich top tracks not yet in previewCache with real iTunes 30s audio previews & YouTube video embeds
 const needPreview = scoredRaw
  .filter(x => !previewCache.has(x.seed.id))
  .slice(0, 8)
  .map(x => x.seed);
 const topSeedSlice = scoredRaw.slice(0, 8).map(x => x.seed);
 await Promise.all([
  needPreview.length > 0
   ? enrichWithItunesPreview(needPreview).then(fetched => {
      for (const [id, info] of fetched) previewCache.set(id, info);
     })
   : Promise.resolve(),
  resolveYoutubeIds(topSeedSlice),
 ]);

 const allTracks: OtoTrack[] = scoredRaw.map(({ seed, matchScore, matchedSignals, explanation }) => {
  const pv = previewCache.get(seed.id);
  const ytId = youtubeCache.get(seed.id) ?? null;
  const lyr = lyricsCache.get(seed.id);
  const q = encodeURIComponent(`${seed.artist} ${seed.title}`);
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
   visualAffinities: seed.visualAffinities,
   animeDNAHints: seed.animeDNAHints,
   culturalStory: seed.culturalStory,
   songMeaning: seed.songMeaning,
   isInstrumental: Boolean(seed.isInstrumental),
   lyrics: lyr?.lyrics ?? null,
   lyricsSource: seed.isInstrumental ? 'Instrumental' : (lyr?.source ?? null),
   previewUrl: pv?.previewUrl ?? null,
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
 return {
  source: hasAnyPreview ? 'itunes+vibe' : 'vibe-catalog',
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
