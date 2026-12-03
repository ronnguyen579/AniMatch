export interface GenreGlossaryEntry {
  titleVi: string;
  description: string;
}

/**
 * Từ điển giải thích tiếng Việt cho các thể loại (Genres), sub-genre,
 * mô típ chuyên sâu (Themes) và nhóm đối tượng (Demographics) trong AniMatch.
 */
const GENRE_GLOSSARY_VI: Record<string, GenreGlossaryEntry> = {
  // --- Action & Combat ---
  Action: {
    titleVi: 'Hành động',
    description: 'Nhịp độ dồn dập với các màn giao tranh, rượt đuổi và dàn dựng chiến đấu giàu năng lượng.',
  },
  Adventure: {
    titleVi: 'Phiêu lưu',
    description: 'Hành trình khám phá vùng đất mới, thực hiện nhiệm vụ lớn và trưởng thành qua thử thách.',
  },
  'Martial Arts': {
    titleVi: 'Võ thuật',
    description: 'Tập trung vào kỹ pháp chiến đấu tay không hoặc binh khí cổ truyền, rèn luyện thân tâm.',
  },
  Mecha: {
    titleVi: 'Robot khổng lồ',
    description: 'Những cỗ máy chiến đấu có người lái, thường gắn liền với chiến tranh, chính trị và khoa học viễn tưởng.',
  },
  Military: {
    titleVi: 'Quân sự',
    description: 'Xoay quanh chiến thuật, kỷ luật quân đội và số phận con người giữa chiến tranh.',
  },
  Samurai: {
    titleVi: 'Võ sĩ đạo',
    description: 'Kiếm sĩ Nhật Bản thời phong kiến với tinh thần danh dự, đấu kiếm và biến cố lịch sử.',
  },
  'Super Power': {
    titleVi: 'Siêu năng lực',
    description: 'Nhân vật sở hữu dị năng đặc biệt, tạo nên các trận đấu chiến thuật và hệ thống sức mạnh sáng tạo.',
  },
  Swordplay: {
    titleVi: 'Kiếm thuật',
    description: 'Nhấn mạnh nghệ thuật đấu kiếm, kỹ thuật xuất chiêu và những màn giao đấu sắc bén.',
  },
  Survival: {
    titleVi: 'Sinh tồn',
    description: 'Nhân vật bị đẩy vào hoàn cảnh khắc nghiệt, buộc phải chiến đấu trí tuệ và bản năng để sống sót.',
  },
  Gore: {
    titleVi: 'Bạo lực nặng',
    description: 'Miêu tả trực diện cảnh thương tích và bạo lực tàn khốc, thường xuất hiện trong tác phẩm u tối.',
  },
  Guns: {
    titleVi: 'Đấu súng',
    description: 'Các màn đọ súng tốc độ cao, đặc vụ, sát thủ hoặc thế giới tội phạm dùng vũ khí hiện đại.',
  },
  Superhero: {
    titleVi: 'Siêu anh hùng',
    description: 'Những anh hùng bảo vệ xã hội bằng năng lực phi thường, đối đầu với ác nhân và trách nhiệm công lý.',
  },
  'Battle Royale': {
    titleVi: 'Đấu trường sinh tử',
    description: 'Nhiều người tham gia một trò chơi hoặc cuộc chiến loại trực tiếp nơi chỉ có ít người sống sót cuối cùng.',
  },
  Ninja: {
    titleVi: 'Nhẫn giả',
    description: 'Nghệ thuật ẩn thân, ám sát và nhẫn thuật huyền bí lấy cảm hứng từ ninja Nhật Bản.',
  },
  Pirates: {
    titleVi: 'Hải tặc',
    description: 'Chuyến hải trình trên đại dương bao la, săn kho báu và tinh thần tự do bất khuất.',
  },

  // --- Fantasy, Isekai & Sci-Fi ---
  Fantasy: {
    titleVi: 'Kỳ ảo',
    description: 'Thế giới hư cấu với phép thuật, chủng tộc huyền thoại, vương quốc cổ và những định luật riêng.',
  },
  Isekai: {
    titleVi: 'Dị giới (Chuyển sinh / Xuyên không)',
    description: 'Nhân vật từ thế giới thực được triệu hồi hoặc tái sinh sang một thế giới khác để bắt đầu cuộc đời mới.',
  },
  'Sci-Fi': {
    titleVi: 'Khoa học viễn tưởng',
    description: 'Công nghệ tương lai, trí tuệ nhân tạo, du hành không gian và các giả thuyết khoa học táo bạo.',
  },
  Space: {
    titleVi: 'Không gian vũ trụ',
    description: 'Bối cảnh ngoài Trái Đất với phi thuyền, thuộc địa không gian và những cuộc chiến liên hành tinh.',
  },
  Cyberpunk: {
    titleVi: 'Cyberpunk (Đô thị công nghệ đen)',
    description: 'Tương lai công nghệ cao nhưng xã hội phân hóa sâu sắc, ngập ánh đèn neon, hacker và tập đoàn quyền lực.',
  },
  Supernatural: {
    titleVi: 'Siêu nhiên',
    description: 'Linh hồn, yêu quái, hiện tượng huyền bí len lỏi ngay trong đời sống thường nhật.',
  },
  'Mahou Shoujo': {
    titleVi: 'Thiếu nữ phép thuật',
    description: 'Các cô gái biến hình sử dụng phép thuật bảo vệ thế giới — từ tươi sáng đến tâm lý u tối.',
  },
  Magic: {
    titleVi: 'Phép thuật',
    description: 'Hệ thống ma pháp, học viện pháp sư và những nghi thức huyền bí giữ vai trò trung tâm cốt truyện.',
  },
  Demons: {
    titleVi: 'Ác quỷ / Yêu ma',
    description: 'Sự xuất hiện của quỷ dữ, khế ước bóng tối hoặc cuộc chiến giữa nhân loại và thế lực ma giới.',
  },
  Vampires: {
    titleVi: 'Ma cà rồng',
    description: 'Sinh vật bất tử khát máu mang không khí gothic, bí ẩn và xung đột giữa bản năng với nhân tính.',
  },
  Mythology: {
    titleVi: 'Thần thoại',
    description: 'Lấy cảm hứng từ truyền thuyết, thần linh và sinh vật cổ xưa của Nhật Bản hoặc thế giới.',
  },
  'Time Travel': {
    titleVi: 'Du hành thời gian',
    description: 'Vòng lặp thời gian, thay đổi quá khứ và hệ quả dây chuyền đầy kịch tính của nghịch lý thời gian.',
  },
  Steampunk: {
    titleVi: 'Hơi nước cổ điển',
    description: 'Thế giới cơ khí bánh răng, khinh khí cầu và công nghệ chạy bằng hơi nước mang hơi hướng thế kỷ 19.',
  },
  'Post-Apocalyptic': {
    titleVi: 'Hậu tận thế',
    description: 'Nền văn minh đã sụp đổ; nhân vật sinh tồn, tái thiết hoặc lặng lẽ đi qua thế giới đổ nát.',
  },
  Dystopian: {
    titleVi: 'Phản địa đàng',
    description: 'Xã hội bị kiểm soát chặt chẽ, mất tự do cá nhân — nơi nhân vật dần thức tỉnh và phản kháng.',
  },
  Aliens: {
    titleVi: 'Người ngoài hành tinh',
    description: 'Cuộc tiếp xúc, chung sống hoặc xung đột giữa loài người với các nền văn minh ngoài Trái Đất.',
  },
  Robots: {
    titleVi: 'Người máy / Android',
    description: 'Mối quan hệ giữa con người và robot, đặt câu hỏi về ký ức, cảm xúc và ranh giới của sự sống.',
  },
  'Urban Fantasy': {
    titleVi: 'Kỳ ảo đô thị',
    description: 'Phép thuật và sinh vật huyền bí ẩn giấu ngay giữa những con phố hiện đại quen thuộc.',
  },
  Dragons: {
    titleVi: 'Rồng huyền thoại',
    description: 'Loài rồng hùng mạnh đóng vai trò bạn đồng hành, biểu tượng quyền năng hoặc thử thách tối thượng.',
  },
  Reincarnation: {
    titleVi: 'Tái sinh / Luân hồi',
    description: 'Nhân vật đầu thai sang kiếp sống mới nhưng vẫn giữ ký ức hoặc kỹ năng từ kiếp trước.',
  },
  'Artificial Intelligence': {
    titleVi: 'Trí tuệ nhân tạo (AI)',
    description: 'Khai thác ý thức của máy móc, công nghệ AI tự học và tác động lên cảm xúc con người.',
  },

  // --- Romance, Comedy & Chill ---
  Romance: {
    titleVi: 'Lãng mạn',
    description: 'Hành trình nảy nở tình cảm, những rung động tinh tế và thử thách của các cặp đôi.',
  },
  Comedy: {
    titleVi: 'Hài hước',
    description: 'Tình huống dở khóc dở cười, lời thoại duyên dáng và nhịp kể mang lại tiếng cười giải trí.',
  },
  'Slice of Life': {
    titleVi: 'Đời thường',
    description: 'Nhịp sống chậm rãi, chân thật ghi lại những khoảnh khắc bình dị nhưng ấm áp mỗi ngày.',
  },
  School: {
    titleVi: 'Học đường',
    description: 'Bối cảnh trường học với tình bạn, câu lạc bộ, lễ hội văn hóa và kỷ niệm tuổi học trò.',
  },
  Harem: {
    titleVi: 'Harem (Nhiều nhân vật theo đuổi)',
    description: 'Một nhân vật trung tâm được nhiều nhân vật khác giới vây quanh và dành tình cảm.',
  },
  'Reverse Harem': {
    titleVi: 'Harem ngược',
    description: 'Nhân vật nữ chính được nhiều chàng trai cá tính khác nhau quan tâm và theo đuổi.',
  },
  CGDCT: {
    titleVi: 'Cute Girls Doing Cute Things',
    description: 'Nhóm nữ sinh đáng yêu cùng sinh hoạt câu lạc bộ, đi chơi và tận hưởng những niềm vui nhẹ nhàng.',
  },
  Iyashikei: {
    titleVi: 'Chữa lành (Healing)',
    description: 'Không khí êm dịu, hầu như không xung đột kịch tính — giúp xoa dịu tâm hồn và giảm căng thẳng.',
  },
  'Love Polygon': {
    titleVi: 'Tình yêu tay ba / Đa giác',
    description: 'Mối quan hệ tình cảm đan xen giữa nhiều nhân vật, tạo nên sự giằng xé và cao trào cảm xúc.',
  },
  Parody: {
    titleVi: 'Nhại / Châm biếm',
    description: 'Bẻ lái hài hước các mô típ kinh điển của anime, văn hóa đại chúng và đời sống.',
  },
  'Gag Humor': {
    titleVi: 'Hài mảng miếng tốc độ cao',
    description: 'Chuỗi tình huống phi lý, biểu cảm phóng đại và câu đùa nối tiếp liên tục để gây cười.',
  },
  Workplace: {
    titleVi: 'Công sở / Nghề nghiệp',
    description: 'Đời sống đi làm, áp lực sự nghiệp, đồng nghiệp và niềm tự hào với nghề của người trưởng thành.',
  },
  Gourmet: {
    titleVi: 'Ẩm thực',
    description: 'Nghệ thuật nấu nướng, thưởng thức món ngon và những câu chuyện ấm lòng xoay quanh bàn ăn.',
  },
  'Boys Love': {
    titleVi: 'Đam mỹ / BL',
    description: 'Tập trung vào chuyện tình cảm lãng mạn và sự đồng cảm giữa các nhân vật nam.',
  },
  'Girls Love': {
    titleVi: 'Bách hợp / Yuri',
    description: 'Khai thác tình yêu và mối gắn kết tinh tế giữa các nhân vật nữ.',
  },
  'Coming of Age': {
    titleVi: 'Trưởng thành',
    description: 'Quá trình nhân vật đối mặt vấp ngã, tìm kiếm bản ngã và bước qua ngưỡng cửa tuổi trẻ.',
  },
  'Romantic Subtext': {
    titleVi: 'Ẩn ý lãng mạn',
    description: 'Tình cảm được gợi mở tinh tế qua ánh nhìn, cử chỉ thay vì tỏ tình trực diện.',
  },
  Tsundere: {
    titleVi: 'Tsundere (Ngoài lạnh trong nóng)',
    description: 'Nhân vật ban đầu tỏ ra gai góc, khó gần nhưng dần bộc lộ sự quan tâm dịu dàng.',
  },
  Kemonomimi: {
    titleVi: 'Tai thú',
    description: 'Nhân vật mang dáng người nhưng có đôi tai hoặc đuôi của loài vật (mèo, cáo, sói…).',
  },

  // --- Drama, Mystery & Mind ---
  Drama: {
    titleVi: 'Chính kịch / Tâm lý cảm xúc',
    description: 'Xung đột nội tâm sâu sắc, biến cố cuộc đời và sự phát triển cảm xúc mạnh mẽ của nhân vật.',
  },
  Psychological: {
    titleVi: 'Tâm lý học / Đấu trí',
    description: 'Đào sâu góc khuất tâm trí, nỗi ám ảnh, thao túng tinh thần và những cuộc đấu trí căng não.',
  },
  Mystery: {
    titleVi: 'Trinh thám / Bí ẩn',
    description: 'Câu đố, vụ án hoặc bí mật lớn được hé lộ dần qua từng manh mối logic.',
  },
  Suspense: {
    titleVi: 'Hồi hộp / Gay cấn',
    description: 'Duy trì cảm giác căng thẳng liên tục khiến người xem luôn nín thở chờ diễn biến tiếp theo.',
  },
  Thriller: {
    titleVi: 'Giật gân',
    description: 'Nhịp độ căng thẳng cao, nguy hiểm rình rập và những cú ngoặt cốt truyện bất ngờ.',
  },
  Horror: {
    titleVi: 'Kinh dị',
    description: 'Gây ám ảnh và rùng rợn qua yếu tố ma quái, siêu nhiên hoặc nỗi sợ tâm lý nguyên thủy.',
  },
  'Avant Garde': {
    titleVi: 'Thể nghiệm / Siêu thực',
    description: 'Phá vỡ cấu trúc kể chuyện và hình ảnh truyền thống, giàu biểu tượng và triết lý nghệ thuật.',
  },
  Detective: {
    titleVi: 'Thám tử',
    description: 'Nhân vật phá án chuyên nghiệp hoặc nghiệp dư lần theo dấu vết để vạch trần sự thật.',
  },
  Historical: {
    titleVi: 'Lịch sử',
    description: 'Bối cảnh các triều đại quá khứ (Edo, Minh Trị, Trung cổ…), tái hiện trang phục và văn hóa xưa.',
  },
  'Organized Crime': {
    titleVi: 'Thế giới ngầm / Mafia / Yakuza',
    description: 'Âm mưu băng đảng, danh dự giang hồ và ranh giới mong manh giữa luật pháp với tội ác.',
  },
  Tragedy: {
    titleVi: 'Bi kịch',
    description: 'Câu chuyện mang màu sắc mất mát, hy sinh và kết cục day dứt đọng lại lâu dài.',
  },
  'Adult Cast': {
    titleVi: 'Dàn nhân vật trưởng thành',
    description: 'Tập trung vào người lớn đi làm, góc nhìn chín chắn và những trăn trở thực tế ngoài trường học.',
  },
  'Anti-Hero': {
    titleVi: 'Phản anh hùng',
    description: 'Nhân vật chính hành động vì mục đích riêng hoặc bất chấp chuẩn mực đạo đức thông thường.',
  },
  Politics: {
    titleVi: 'Chính trị / Mưu lược',
    description: 'Đấu tranh quyền lực, ngoại giao, quản trị quốc gia và những bàn cờ lợi ích phức tạp.',
  },
  Conspiracy: {
    titleVi: 'Âm mưu ngầm',
    description: 'Tổ chức bí mật đứng sau giật dây các sự kiện lớn, buộc nhân vật phải lần tìm sự thật.',
  },
  Revenge: {
    titleVi: 'Báo thù',
    description: 'Động lực cốt truyện xoay quanh hành trình đòi lại công lý hoặc trả giá cho tổn thương quá khứ.',
  },
  Philosophy: {
    titleVi: 'Triết lý / Suy tưởng',
    description: 'Đặt ra câu hỏi sâu sắc về ý nghĩa tồn tại, đạo đức, tự do ý chí và bản chất con người.',
  },

  // --- Sports, Music & Culture ---
  Sports: {
    titleVi: 'Thể thao',
    description: 'Tinh thần thi đấu rực lửa, tập luyện vượt giới hạn bản thân và cảm xúc chiến thắng.',
  },
  'Team Sports': {
    titleVi: 'Thể thao đồng đội',
    description: 'Bóng rổ, bóng chuyền, bóng đá… đề cao chiến thuật phối hợp và tình đồng đội gắn kết.',
  },
  Music: {
    titleVi: 'Âm nhạc',
    description: 'Ban nhạc, nhạc cổ điển hay sáng tác ca khúc — nơi âm thanh trở thành ngôn ngữ của cảm xúc.',
  },
  'Idols (Female)': {
    titleVi: 'Thần tượng nữ (Idol)',
    description: 'Hành trình tập luyện, tỏa sáng trên sân khấu và theo đuổi ước mơ của các nhóm nhạc nữ.',
  },
  'Idols (Male)': {
    titleVi: 'Thần tượng nam (Idol)',
    description: 'Các nhóm nhạc thần tượng nam với màn trình diễn sôi động và câu chuyện hậu trường showbiz.',
  },
  Idol: {
    titleVi: 'Thần tượng (Idol)',
    description: 'Thế giới biểu diễn thần tượng Nhật Bản với ánh đèn sân khấu, âm nhạc và nỗ lực không ngừng.',
  },
  'Strategy Game': {
    titleVi: 'Trò chơi trí tuệ / Chiến thuật',
    description: 'Cờ vây, shogi, đấu bài hoặc trò chơi chiến lược đòi hỏi tính toán từng nước đi.',
  },
  'Video Game': {
    titleVi: 'Trò chơi điện tử / Game',
    description: 'Xoay quanh game thủ, thế giới game thực tế ảo (VRMMO) hoặc văn hóa eSports.',
  },
  Racing: {
    titleVi: 'Đua tốc độ',
    description: 'Đua xe hơi, mô tô hay đường đua nghẹt thở nơi kỹ thuật cầm lái quyết định tất cả.',
  },
  'Performing Arts': {
    titleVi: 'Nghệ thuật biểu diễn',
    description: 'Sân khấu kịch, múa ballet, rakugo hoặc diễn xuất — tôn vinh đam mê đứng dưới ánh đèn.',
  },
  'Visual Arts': {
    titleVi: 'Mỹ thuật / Hội họa',
    description: 'Vẽ tranh, nhiếp ảnh, thiết kế và hành trình tìm kiếm phong cách sáng tạo của người nghệ sĩ.',
  },
  'Award Winning': {
    titleVi: 'Đoạt giải thưởng',
    description: 'Những tác phẩm được giới phê bình ghi nhận và vinh danh tại các giải thưởng uy tín.',
  },
  Anthropomorphic: {
    titleVi: 'Nhân hóa',
    description: 'Động vật hoặc vật thể mang hình dáng, tư duy và xã hội tương tự con người.',
  },
  Pets: {
    titleVi: 'Thú cưng / Động vật',
    description: 'Tình cảm gắn bó ấm áp và đáng yêu giữa con người với những người bạn bốn chân.',
  },
  'Otaku Culture': {
    titleVi: 'Văn hóa Otaku',
    description: 'Đam mê anime, manga, cosplay, figure và đời sống của cộng đồng yêu thích văn hóa đại chúng Nhật.',
  },
  'High Stakes Game': {
    titleVi: 'Trò chơi sinh tử / Đánh cược lớn',
    description: 'Những ván cược đầy rủi ro nơi tiền bạc, danh dự hoặc cả tính mạng được đặt lên bàn cân.',
  },

  // --- Demographics ---
  Shounen: {
    titleVi: 'Thiếu niên nam (Shounen)',
    description: 'Hướng tới độc giả trẻ nam (12–18 tuổi): giàu nhiệt huyết, tình bạn, vượt khó và hành động sôi nổi.',
  },
  Seinen: {
    titleVi: 'Thanh niên trưởng thành (Seinen)',
    description: 'Hướng tới khán giả nam trưởng thành (18+): cốt truyện sâu sắc, thực tế, tâm lý phức tạp hoặc u tối hơn.',
  },
  Shoujo: {
    titleVi: 'Thiếu nữ (Shoujo)',
    description: 'Hướng tới độc giả trẻ nữ: nhấn mạnh cảm xúc lãng mạn, mối quan hệ tinh tế và nét vẽ mềm mại.',
  },
  Josei: {
    titleVi: 'Phụ nữ trưởng thành (Josei)',
    description: 'Hướng tới khán giả nữ trưởng thành: khai thác tình yêu, sự nghiệp và cuộc sống một cách chín chắn, đời thực.',
  },
  Kids: {
    titleVi: 'Thiếu nhi (Kodomo)',
    description: 'Nội dung trong sáng, vui tươi và giàu tính giáo dục phù hợp cho trẻ em và cả gia đình.',
  },

  // --- Additional Deep Themes ---
  Iyashi: {
    titleVi: 'Chữa lành',
    description: 'Tác phẩm nhẹ nhàng, thư giãn và mang lại cảm giác bình yên.',
  },
  'Time Loop': {
    titleVi: 'Vòng lặp thời gian',
    description: 'Nhân vật lặp đi lặp lại cùng một khoảng thời gian để tìm cách phá vỡ kết cục định mệnh.',
  },
  'Female Protagonist': {
    titleVi: 'Nhân vật chính nữ',
    description: 'Câu chuyện được dẫn dắt qua góc nhìn và hành trình của nhân vật trung tâm là nữ.',
  },
  'Male Protagonist': {
    titleVi: 'Nhân vật chính nam',
    description: 'Câu chuyện xoay quanh hành trình và góc nhìn của nhân vật trung tâm là nam.',
  },
  'Ensemble Cast': {
    titleVi: 'Dàn nhân vật đông đảo',
    description: 'Nhiều tuyến nhân vật cùng có vai trò quan trọng, đan xen góc nhìn tạo nên bức tranh rộng lớn.',
  },
  'Episodic': {
    titleVi: 'Từng tập độc lập',
    description: 'Mỗi tập là một câu chuyện nhỏ trọn vẹn, dễ xem thoải mái theo từng khung cảm xúc.',
  },
  'Meta': {
    titleVi: 'Phá vỡ bức tường thứ 4',
    description: 'Tác phẩm tự ý thức về bản thân như một bộ anime/truyện và đối thoại trực tiếp với khán giả.',
  },
  'Noir': {
    titleVi: 'Noir (Trinh thám u tối)',
    description: 'Ánh sáng tương phản mạnh, không khí trầm mặc, thế giới tội phạm và đạo đức xám.',
  },
  'Rural': {
    titleVi: 'Nông thôn yên bình',
    description: 'Làng quê Nhật Bản thanh tĩnh, gần gũi thiên nhiên và nhịp sống giản dị xa phố thị.',
  },
  'Urban': {
    titleVi: 'Đô thị hiện đại',
    description: 'Bối cảnh thành phố sôi động với nhịp sống nhanh, tòa nhà cao tầng và ánh đèn đêm.',
  },
  'Family': {
    titleVi: 'Gia đình',
    description: 'Tình thân, sự sẻ chia giữa các thế hệ và ý nghĩa của mái ấm gia đình.',
  },
  'Crossdressing': {
    titleVi: 'Cải trang giới tính',
    description: 'Nhân vật hóa trang theo phong cách của giới tính khác vì hoàn cảnh, sở thích hoặc nghệ thuật.',
  },
  'Gender Bending': {
    titleVi: 'Hoán đổi giới tính',
    description: 'Nhân vật bị biến đổi giới tính hoặc hoán đổi cơ thể, tạo nên tình huống hài hước hoặc chiêm nghiệm.',
  },
  'Memory Manipulation': {
    titleVi: 'Thao túng ký ức',
    description: 'Xóa bỏ, cấy ghép hoặc đánh mất ký ức là mắt xích trung tâm của bí ẩn cốt truyện.',
  },
  'Lost Civilization': {
    titleVi: 'Nền văn minh thất lạc',
    description: 'Khám phá di tích cổ đại, công nghệ bị lãng quên và bí mật của thế giới đã biến mất.',
  },
  'Space Opera': {
    titleVi: 'Sử thi không gian',
    description: 'Quy mô thiên hà rộng lớn với đế chế vũ trụ, hạm đội chiến hạm và những bản anh hùng ca.',
  },
  'Real Robot': {
    titleVi: 'Mecha thực tế',
    description: 'Robot được nhìn nhận như khí tài quân sự thực thụ với chiến thuật, bảo trì và hậu quả chiến tranh.',
  },
  'Super Robot': {
    titleVi: 'Siêu Robot nhiệt huyết',
    description: 'Những cỗ máy khổng lồ mang sức mạnh phi thường, đề cao tinh thần dũng cảm và những đòn kết liễu rực lửa.',
  },
  'Cultivation': {
    titleVi: 'Tu tiên / Tu luyện',
    description: 'Hành trình rèn luyện linh khí, đột phá cảnh giới và chinh phục con đường trường sinh.',
  },
  'Dungeon': {
    titleVi: 'Hầm ngục (Dungeon)',
    description: 'Thám hiểm mê cung nhiều tầng, chiến đấu với quái vật và thu thập trang bị cổ xưa.',
  },
  'Villainess': {
    titleVi: 'Nữ phản diện (Villainess)',
    description: 'Nhân vật chuyển sinh vào vai tiểu thư phản diện và tìm cách đảo ngược kết cục bi thảm của mình.',
  },
  'Chibi': {
    titleVi: 'Tạo hình Chibi',
    description: 'Phong cách vẽ nhân vật nhỏ nhắn, đầu to đáng yêu thường dùng trong các tập ngắn hài hước.',
  },
  'Iyashikei / Healing': {
    titleVi: 'Chữa lành',
    description: 'Nhịp điệu chậm rãi, êm ái giúp thư giãn và xoa dịu tâm trạng.',
  },
  'Vampire': {
    titleVi: 'Ma cà rồng',
    description: 'Sinh vật bất tử huyền bí với bầu không khí gothic và xung đột giữa khát máu với tình người.',
  },
  'Yandere': {
    titleVi: 'Yandere',
    description: 'Nhân vật mang tình yêu cuồng nhiệt đến mức ám ảnh, sẵn sàng làm mọi cách để độc chiếm người mình yêu.',
  },
  'Kuudere': {
    titleVi: 'Kuudere',
    description: 'Nhân vật vẻ ngoài điềm tĩnh, ít biểu cảm nhưng bên trong lại rất sâu sắc và chân thành.',
  },
  'Witches': {
    titleVi: 'Phù thủy',
    description: 'Thế giới pháp sư và phù thủy với chổi bay, dược thảo, nghi lễ và hành trình du hành kỳ diệu.',
  },
  'Zombies': {
    titleVi: 'Xác sống (Zombie)',
    description: 'Đại dịch xác sống thử thách bản năng sinh tồn, niềm tin và nhân tính giữa khủng hoảng.',
  },
  'Ghosts': {
    titleVi: 'Bóng ma / Linh hồn',
    description: 'Câu chuyện về hồn ma, ký ức chưa siêu thoát — có thể rùng rợn hoặc đầy cảm động.',
  },
  'Angels': {
    titleVi: 'Thiên thần',
    description: 'Sinh thể thiêng liêng mang đôi cánh, thường gắn với cuộc chiến giữa ánh sáng, định mệnh và đức tin.',
  },
  'Elves': {
    titleVi: 'Tiên tộc (Elf)',
    description: 'Chủng tộc trường thọ, tinh thông phép thuật và gắn bó với thiên nhiên trong thế giới kỳ ảo.',
  },
  'Cyborg': {
    titleVi: 'Người cơ khí (Cyborg)',
    description: 'Con người được cấy ghép bộ phận máy móc, đặt ra câu hỏi về bản sắc trong kỷ nguyên công nghệ.',
  },
  'Delinquents': {
    titleVi: 'Bất hảo học đường',
    description: 'Những học sinh cá biệt nổi loạn nhưng thường ẩn chứa lòng nghĩa khí và tình bạn chân thành.',
  },
  'Tomboy': {
    titleVi: 'Nữ cá tính mạnh (Tomboy)',
    description: 'Nhân vật nữ năng động, thẳng thắn và mang phong cách mạnh mẽ đầy cuốn hút.',
  },
  'Maid': {
    titleVi: 'Hầu gái (Maid)',
    description: 'Nhân vật quản gia hoặc hầu gái trong dinh thự cổ điển hay quán cà phê phong cách Nhật Bản.',
  },
  'Teacher': {
    titleVi: 'Giáo viên',
    description: 'Câu chuyện xoay quanh người thầy truyền cảm hứng hoặc mối quan hệ thầy trò đáng nhớ.',
  },
  'Band': {
    titleVi: 'Ban nhạc',
    description: 'Hành trình lập ban nhạc, tập luyện tại phòng thu và cháy hết mình trên sân khấu livehouse.',
  },
  'Classic Literature': {
    titleVi: 'Văn học kinh điển',
    description: 'Chuyển thể hoặc lấy cảm hứng từ các tác phẩm văn học nổi tiếng của Nhật Bản và thế giới.',
  },
  'Environmental': {
    titleVi: 'Thiên nhiên & Môi trường',
    description: 'Mối quan hệ giữa con người và tự nhiên, gửi gắm thông điệp bảo vệ hệ sinh thái.',
  },
  'Medicine': {
    titleVi: 'Y học',
    description: 'Công việc cứu người của bác sĩ, dược sĩ và những lựa chọn đạo đức trong ngành y.',
  },
  'Photography': {
    titleVi: 'Nhiếp ảnh',
    description: 'Lưu giữ khoảnh khắc qua ống kính máy ảnh và khám phá vẻ đẹp ẩn giấu quanh cuộc sống.',
  },
  'Travel': {
    titleVi: 'Du lịch / Lữ hành',
    description: 'Khám phá những miền đất mới, phong cảnh thiên nhiên và văn hóa địa phương trên từng chặng đường.',
  },
  'Camping': {
    titleVi: 'Cắm trại ngoài trời',
    description: 'Trải nghiệm dựng lều, nấu ăn bên bếp lửa và tận hưởng không khí trong lành giữa thiên nhiên.',
  },

  // --- 18+ Adult Genres & Tags ---
  Ecchi: {
    titleVi: 'Ecchi (Gợi cảm nhẹ)',
    description: 'Yếu tố hài hước gợi cảm, fanservice nhẹ nhàng nhưng không đi vào nội dung người lớn trực diện.',
  },
  Erotica: {
    titleVi: 'Erotica (Lãng mạn 18+)',
    description: 'Tác phẩm dành cho người trưởng thành (18+) tập trung vào chủ đề tình cảm và yếu tố gợi cảm mạnh.',
  },
  Hentai: {
    titleVi: 'Hentai (Nội dung 18+)',
    description: 'Anime dành riêng cho khán giả đủ 18 tuổi trở lên với nội dung người lớn trực diện.',
  },
  Succubus: {
    titleVi: 'Ác ma quyến rũ (18+)',
    description: 'Nhân vật yêu ma huyền thoại thường xuất hiện trong các tác phẩm fantasy người lớn.',
  },
  MILF: {
    titleVi: 'Nhân vật nữ trưởng thành (18+)',
    description: 'Tập trung vào tuyến nhân vật nữ chín chắn trong danh mục nội dung 18+.',
  },
  Netorare: {
    titleVi: 'Netorare / NTR (18+)',
    description: 'Mô típ kịch tính người lớn xoay quanh sự phản bội trong mối quan hệ tình cảm.',
  },
};

const LOWER_INDEX = new Map<string, GenreGlossaryEntry>(
  Object.entries(GENRE_GLOSSARY_VI).map(([k, v]) => [k.toLowerCase(), v])
);

/** Trả về tiêu đề và giải thích tiếng Việt ngắn gọn cho bất kỳ Genre, Sub-Genre, Theme hoặc Demographic nào. */
export function getGenreExplanationVi(tag: string): GenreGlossaryEntry {
  const clean = tag.trim();
  const exact = GENRE_GLOSSARY_VI[clean] ?? LOWER_INDEX.get(clean.toLowerCase());
  if (exact) return exact;
  return {
    titleVi: clean,
    description: `Chủ đề "${clean}" — dùng để lọc và định hướng gu đề xuất anime mang yếu tố hoặc bối cảnh này.`,
  };
}
