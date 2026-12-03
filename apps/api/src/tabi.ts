import { formatVisualStyleTag, type TabiAction, type TabiBridgeResponse, type TabiSpot, type YomiRadarAxis } from '@animatch/shared';
import type { DomainFeedbackRow } from './oto.js';

interface SeedSpot {
 id: string;
 name: string;
 nameJa: string;
 prefecture: string;
 region: string;
 bestSeason: string;
 atmosphere: string[];
 culturalTags: string[];
 visualAffinities: string[];
 animeDNAHints: string[];
 animeParallels: string[];
 sceneConnection: {
  animeTitle: string;
  sceneDescription: string;
  realLifeNote: string;
 };
 wikimediaQuery: string;
 fallbackImageUrl?: string;
 hook: string;
 culturalStory: string;
 travelTip: string;
 coordinates: { lat: number; lng: number };
}

const TABI_CATALOG: SeedSpot[] = [
 {
  id: 'tabi-suga-shrine',
  name: 'Bậc thang Đền Suga (Yotsuya, Shinjuku)',
  nameJa: '須賀神社・男坂',
  prefecture: 'Tokyo',
  region: 'Kanto',
  bestSeason: 'Spring / Golden Hour',
  atmosphere: ['Shinkai Sky', 'Urban Nostalgia', 'Bittersweet'],
  culturalTags: ['Shinto Shrine', 'Seichi Junrei', 'Tokyo Stairs'],
  visualAffinities: ['style_cinematic_atmospheric', 'style_warm_nostalgic', 'lighting_bright_airy', 'palette_vibrant'],
  animeDNAHints: ['Romance', 'Drama', 'Supernatural', 'Slice of Life'],
  animeParallels: ['Kimi no Na wa. (Your Name)', 'Weathering With You', 'Suzume'],
  sceneConnection: {
   animeTitle: 'Kimi no Na wa. (Your Name) — Shinkai Makoto',
   sceneDescription: 'Khoảnh khắc cuối phim khi Taki và Mitsuha lướt qua nhau rồi quay đầu hỏi "Tên cậu là gì?" dưới bầu trời Tokyo rực nắng.',
   realLifeNote: 'Bậc thang đá dốc với lan can màu đỏ son dẫn lên Đền Suga ngoài đời giống hệt từng góc máy, cột điện và mái nhà trong phim.',
  },
  wikimediaQuery: 'Suga Jinjya Yotsuya Tokyo',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Suga_Jinjya_2012_Yotsuya_Tokyo.JPG/960px-Suga_Jinjya_2012_Yotsuya_Tokyo.JPG',
  hook: 'Con dốc bậc thang lát gạch đỏ bình dị giữa khu dân cư Yotsuya, nơi ánh nắng chiều biến cả đường chân trời Tokyo thành khung hình của Shinkai Makoto.',
  culturalStory: 'Đền Suga được dựng từ đầu thời Edo năm 1634; sau thành công của Kimi no Na wa. (2016), bậc thang trước đền trở thành thánh địa hành hương anime nổi tiếng nhất thế giới.',
  travelTip: 'Đi bộ từ ga Yotsuya khoảng 10 phút vào lúc 16:30–17:30 để bắt đúng ánh sáng vàng chéo qua bậc thang.',
  coordinates: { lat: 35.6852, lng: 139.7224 },
 },
 {
  id: 'tabi-shinjuku-gyoen',
  name: 'Vườn Quốc gia Shinjuku Gyoen & Nhà chòi Gỗ',
  nameJa: '新宿御苑',
  prefecture: 'Tokyo',
  region: 'Kanto',
  bestSeason: 'Rainy June / Sakura',
  atmosphere: ['Rainy Garden', 'Poetic Quiet', 'Emerald Light'],
  culturalTags: ['Imperial Garden', 'Rain Pavilion', 'Botanical'],
  visualAffinities: ['style_cinematic_atmospheric', 'style_painterly_watercolor', 'palette_muted', 'lighting_bright_airy'],
  animeDNAHints: ['Romance', 'Drama', 'Slice of Life', 'Psychological'],
  animeParallels: ['Kotonoha no Niwa (The Garden of Words)', '5 Centimeters per Second'],
  sceneConnection: {
   animeTitle: 'Kotonoha no Niwa (The Garden of Words) — Shinkai Makoto',
   sceneDescription: 'Những buổi sáng tháng 6 mưa rào, Takao trốn học ngồi vẽ giày trong chòi gỗ bên hồ và tình cờ gặp Yukino dưới tán lá xanh thẫm.',
   realLifeNote: 'Nhà chòi gỗ Azumaya bên hồ trong Shinjuku Gyoen cùng tòa tháp NTT Docomo Yoyogi ẩn hiện sau rặng cây hoàn toàn có thật 100%.',
  },
  wikimediaQuery: 'Shinjuku Gyoen National Garden pavilion',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/Shinjuku_Gyoen_National_Garden_-_sakura_3.JPG/960px-Shinjuku_Gyoen_National_Garden_-_sakura_3.JPG',
  hook: 'Ốc đảo xanh tĩnh lặng giữa lòng Shinjuku ồn ã, nơi tiếng mưa rơi trên mặt hồ và rặng liễu rủ tái hiện trọn vẹn chất thơ của Kotonoha no Niwa.',
  culturalStory: 'Từng là khu vườn hoàng gia thời Minh Trị kết hợp 3 phong cách Nhật Bản, Anh và Pháp với hơn 1.000 cây anh đào.',
  travelTip: 'Tìm chòi gỗ gần khu Vườn Nhật (Japanese Traditional Garden) vào một buổi sáng trời nhiều mây hoặc mưa nhẹ.',
  coordinates: { lat: 35.6852, lng: 139.7101 },
 },
 {
  id: 'tabi-sangubashi-crossing',
  name: 'Đường ray Sangubashi & Chuyển tàu Shinjuku',
  nameJa: '参宮橋・小田急線踏切',
  prefecture: 'Tokyo',
  region: 'Kanto',
  bestSeason: 'Spring / Dusk',
  atmosphere: ['Melancholic Transit', 'Dusk Train', 'Urban Distance'],
  culturalTags: ['Railway Crossing', 'Tokyo Commute', 'Sakura Track'],
  visualAffinities: ['style_cinematic_atmospheric', 'style_warm_nostalgic', 'tone_cool', 'palette_pastel'],
  animeDNAHints: ['Romance', 'Drama', 'Slice of Life', 'Coming of Age'],
  animeParallels: ['5 Centimeters per Second', 'Your Name', 'Suzume'],
  sceneConnection: {
   animeTitle: '5 Centimeters per Second — Shinkai Makoto',
   sceneDescription: 'Cảnh cao trào ở hồi 3 khi Takaki và Akari lướt qua nhau ở giao lộ đường ray Odakyu, đoàn tàu chạy qua chia cắt hai người mãi mãi.',
   realLifeNote: 'Giao lộ đường sắt cạnh ga Sangubashi (tuyến Odakyu) vẫn giữ nguyên rào chắn vàng-đen và góc nhìn hướng về Yoyogi.',
  },
  wikimediaQuery: 'Sangubashi Station Tokyo',
  hook: 'Tiếng chuông chắn tàu Odakyu vang lên giữa chiều tà Tokyo — biểu tượng cho khoảng cách vô hình và những chuyến tàu tuổi trẻ trong phim Shinkai.',
  culturalStory: 'Tuyến đường sắt Odakyu chạy xuyên qua các khu dân cư yên tĩnh phía tây Shinjuku thường xuyên xuất hiện trong các tác phẩm đầu tay của Shinkai Makoto.',
  travelTip: 'Đi tuyến Odakyu từ ga Shinjuku chỉ mất 2 trạm tới Sangubashi, kết hợp đi bộ sang công viên Yoyogi.',
  coordinates: { lat: 35.6787, lng: 139.6939 },
 },
 {
  id: 'tabi-shinjuku-omoide',
  name: 'Shinjuku Omoide Yokocho & Kabukicho',
  nameJa: '新宿・思い出横丁',
  prefecture: 'Tokyo',
  region: 'Kanto',
  bestSeason: 'Autumn / Night',
  atmosphere: ['Neon Noir', 'Cyberpunk Alley', 'Urban Rain'],
  culturalTags: ['Izakaya', 'Showa Retro', 'Nightlife'],
  visualAffinities: ['style_cyberpunk_neon', 'lighting_dark_noir', 'tone_neon', 'style_monochrome_noir'],
  animeDNAHints: ['Cyberpunk', 'Mystery', 'Psychological', 'Sci-Fi', 'Adult Cast'],
  animeParallels: ['Akira', 'Psycho-Pass', 'Your Name', 'Chainsaw Man'],
  sceneConnection: {
   animeTitle: 'Kimi no Na wa. (Your Name) & Cyberpunk Tokyo',
   sceneDescription: 'Những góc phố Shinjuku về đêm nơi ánh đèn cao ốc, cầu vượt Yodobashi và biển hiệu neon xuất hiện dày đặc trong các cảnh chuyển thời gian của Taki.',
   realLifeNote: 'Ngã tư Omoide Yokocho và cầu vượt Shinjuku West Exit vẫn giữ nguyên bầu không khí giao thoa giữa Showa cũ và Tokyo hiện đại.',
  },
  wikimediaQuery: 'Omoide Yokocho Shinjuku',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Skyscrapers_of_Shinjuku_2009_January.jpg/960px-Skyscrapers_of_Shinjuku_2009_January.jpg',
  hook: 'Những con hẻm nhỏ chỉ vừa hai người lách qua, nghi ngút khói yakitori dưới ánh đèn lồng đỏ và biển neon rực sáng giữa lòng Tokyo.',
  culturalStory: 'Omoide Yokocho giữ nguyên kiến trúc quán ăn Showa từ thập niên 1940 đối lập hoàn toàn với những tòa tháp kính Shinjuku ngay sau lưng.',
  travelTip: 'Đi sau 19:00, đặc biệt đẹp vào những tối mưa nhẹ khi ánh đèn neon phản chiếu xuống mặt đường ướt.',
  coordinates: { lat: 35.6929, lng: 139.6995 },
 },
 {
  id: 'tabi-kamakura-enoden',
  name: 'Kamakura & Đường sắt ven biển Enoden',
  nameJa: '鎌倉・江ノ電',
  prefecture: 'Kanagawa',
  region: 'Kanto',
  bestSeason: 'Summer / June Hydrangea',
  atmosphere: ['Coastal Youth', 'Sunlit Nostalgia', 'Ocean Breeze'],
  culturalTags: ['Seaside Railway', 'Shrines', 'School Youth'],
  visualAffinities: ['style_warm_nostalgic', 'lighting_bright_airy', 'palette_pastel', 'style_retro_cel'],
  animeDNAHints: ['Slice of Life', 'Romance', 'Sports', 'School', 'Coming of Age'],
  animeParallels: ['Slam Dunk', 'Rascal Does Not Dream', 'Bocchi the Rock! (Enoshima)'],
  sceneConnection: {
   animeTitle: 'Slam Dunk & Seishun Buta Yarou',
   sceneDescription: 'Khoảnh khắc Sakuragi Hanamichi đứng trước rào chắn đường ray ga Kamakurakokomae khi đoàn tàu Enoden xanh lướt qua nền biển lấp lánh.',
   realLifeNote: 'Giao lộ đường sắt ngay trước cổng trường THPT Kamakura ngoài đời vẫn giữ nguyên từng biển báo và đường ray hướng ra vịnh Sagami.',
  },
  wikimediaQuery: 'Kamakurakokomae Station Enoden',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cd/Kamakurakokomae_station_2020_8_21.jpg/960px-Kamakurakokomae_station_2020_8_21.jpg',
  hook: 'Chuyến tàu điện màu xanh lá lướt sát qua sân nhà dân, dừng ngay giao lộ nơi biển xanh Thái Bình Dương mở ra rực nắng.',
  culturalStory: 'Kamakura từng là cố đô của Mạc phủ thế kỷ 12, nay hòa quyện giữa đền cổ Zen và nhịp sống học đường ven biển phóng khoáng.',
  travelTip: 'Mua vé ngày Noriorikun của tuyến Enoden để xuống ga Kamakurakokomae lúc hoàng hôn.',
  coordinates: { lat: 35.3067, lng: 139.5005 },
 },
 {
  id: 'tabi-takayama-shirakawa',
  name: 'Hida-Takayama & Làng cổ Shirakawa-go',
  nameJa: '飛騨高山・白川郷',
  prefecture: 'Gifu',
  region: 'Chubu',
  bestSeason: 'Winter / Autumn',
  atmosphere: ['Mountain Quiet', 'Folklore Mystery', 'Iyashikei'],
  culturalTags: ['Gassho-zukuri', 'Edo Town', 'Mountain Craft'],
  visualAffinities: ['style_painterly_watercolor', 'style_warm_nostalgic', 'palette_muted'],
  animeDNAHints: ['Mystery', 'Iyashikei', 'Historical', 'Slice of Life', 'Rural'],
  animeParallels: ['Hyouka', 'Higurashi', 'Your Name (Hida-Furukawa)'],
  sceneConnection: {
   animeTitle: 'Kimi no Na wa. (Your Name) — Hida-Furukawa & Hyouka',
   sceneDescription: 'Cảnh Taki bước xuống cây cầu vượt ga Hida-Furukawa và ngồi hỏi thông tin thị trấn Itomori trên băng ghế gỗ của thư viện thành phố Hida.',
   realLifeNote: 'Ga Hida-Furukawa, đền Ketawakamiya và bến xe buýt ngoài đời là nguyên mẫu trực tiếp được Shinkai Makoto khảo sát cho hành trình tìm Mitsuha.',
  },
  wikimediaQuery: 'Shirakawa-go Gassho',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Gassho-zukuri_farmhouse-01.jpg/960px-Gassho-zukuri_farmhouse-01.jpg',
  hook: 'Những ngôi nhà mái tranh dốc đứng giữa thung lũng tuyết trắng và phố gỗ thời Edo tĩnh lặng bên dòng sông Miyagawa.',
  culturalStory: 'Kiến trúc Gassho-zukuri ("chắp tay cầu nguyện") giúp mái nhà chịu được lớp tuyết dày hàng mét vùng núi Hida suốt hàng trăm năm.',
  travelTip: 'Ghé ga Hida-Furukawa cách Takayama 15 phút tàu để cảm nhận trọn vẹn không khí thị trấn cổ ít khách du lịch.',
  coordinates: { lat: 36.2578, lng: 136.9062 },
 },
 {
  id: 'tabi-uji-kyoto',
  name: 'Uji & Cầu Uji River (Kyoto)',
  nameJa: '宇治・平等院',
  prefecture: 'Kyoto',
  region: 'Kansai',
  bestSeason: 'Spring / Autumn',
  atmosphere: ['Artistic Calm', 'Heritage River', 'Poetic'],
  culturalTags: ['Matcha Capital', 'Heian Literature', 'Temples'],
  visualAffinities: ['style_painterly_watercolor', 'style_pastel_dreamy', 'tone_warm'],
  animeDNAHints: ['Music', 'Drama', 'Historical', 'Slice of Life', 'School'],
  animeParallels: ['Sound! Euphonium', 'The Tale of Genji', 'Clannad'],
  sceneConnection: {
   animeTitle: 'Hibike! Euphonium (Sound! Euphonium) — Kyoto Animation',
   sceneDescription: 'Cảnh Kumiko ngồi bên băng ghế đỏ cạnh cầu Uji và leo lên đài ngắm cảnh núi Daikichiyama thổi kèn giữa đêm thành phố sáng đèn.',
   realLifeNote: 'Đoạn bờ sông Uji, cầu Asagiri và tượng đồng bên sông được Kyoto Animation tái hiện tỉ mỉ đến từng cột đèn đường.',
  },
  wikimediaQuery: 'Byodoin Phoenix Hall Uji',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Byodoin_Phoenix_Hall_Uji_2009.jpg/960px-Byodoin_Phoenix_Hall_Uji_2009.jpg',
  hook: 'Thị trấn trà xanh bên dòng sông Uji êm ả — nơi các học sinh trường nhạc ngồi tập kèn trên bờ sông mỗi buổi chiều tà.',
  culturalStory: 'Uji là cái nôi của trà đạo Nhật Bản và là bối cảnh 10 chương cuối của kiệt tác văn học thế kỷ 11 Truyện Genji.',
  travelTip: 'Đi bộ dọc bờ sông từ chùa Byodoin lên núi Daikichiyama trước hoàng hôn để ngắm toàn cảnh thị trấn.',
  coordinates: { lat: 34.8893, lng: 135.8077 },
 },
 {
  id: 'tabi-fushimi-inari',
  name: 'Fushimi Inari Taisha (Senbon Torii)',
  nameJa: '伏見稲荷大社',
  prefecture: 'Kyoto',
  region: 'Kansai',
  bestSeason: 'All Year / Dawn',
  atmosphere: ['Sacred Folklore', 'Crimson Tunnel', 'Mystical'],
  culturalTags: ['Shinto Shrine', 'Kitsune Lore', 'Mountain Trail'],
  visualAffinities: ['style_gothic_dark', 'lighting_high_contrast', 'palette_vibrant'],
  animeDNAHints: ['Supernatural', 'Mythology', 'Fantasy', 'Historical', 'Demons'],
  animeParallels: ['Inari Konkon', 'Demon Slayer', 'Monogatari', 'Noragami'],
  sceneConnection: {
   animeTitle: 'Inari, Konkon, Koi Iroha & Suzume (Cổng Torii linh thiêng)',
   sceneDescription: 'Những hành lang cổng Torii đỏ rực dẫn vào thế giới thần linh và ký ức trong các tác phẩm kỳ ảo Nhật Bản.',
   realLifeNote: 'Hơn 10.000 cổng Torii tại Fushimi Inari uốn lượn lên đỉnh núi Inari tạo nên đường hầm ánh sáng huyền ảo lúc bình minh.',
  },
  wikimediaQuery: 'Fushimi Inari Taisha torii path',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Torii_path_with_lantern_at_Fushimi_Inari_Taisha_Shrine%2C_Kyoto%2C_Japan.jpg/960px-Torii_path_with_lantern_at_Fushimi_Inari_Taisha_Shrine%2C_Kyoto%2C_Japan.jpg',
  hook: 'Hàng nghìn cổng Torii đỏ son nối tiếp nhau xuyên qua rừng trúc trên núi Inari, dẫn vào thế giới thần linh Shinto.',
  culturalStory: 'Đền thờ thần Inari (thần mùa màng và cáo trắng Kitsune) với truyền thống các doanh nghiệp và gia đình dâng tặng cổng Torii suốt nhiều thế kỷ.',
  travelTip: 'Leo núi lúc 6:00 sáng hoặc sau 20:00 để đi qua đường hầm cổng đỏ trong sự tĩnh lặng tuyệt đối.',
  coordinates: { lat: 34.9671, lng: 135.7727 },
 },
 {
  id: 'tabi-shimokitazawa',
  name: 'Shimokitazawa Indie District',
  nameJa: '下北沢',
  prefecture: 'Tokyo',
  region: 'Kanto',
  bestSeason: 'Spring / Autumn',
  atmosphere: ['Indie Livehouse', 'Bohemian Vintage', 'Creative'],
  culturalTags: ['Live Music', 'Vinyl Shops', 'Vintage Fashion'],
  visualAffinities: ['style_sketchy_ink', 'style_moe_vibrant', 'tone_warm'],
  animeDNAHints: ['Music', 'Comedy', 'Slice of Life', 'Drama', 'Band'],
  animeParallels: ['Bocchi the Rock! (Shelter)', 'NANA', 'Beck'],
  sceneConnection: {
   animeTitle: 'Bocchi the Rock! — Livehouse STARRY (Shelter)',
   sceneDescription: 'Hitori Goto run rẩy ôm đàn bước xuống cầu thang hẹp của livehouse tầng hầm STARRY trong buổi diễn đầu đời của Kessoku Band.',
   realLifeNote: 'Quán Shimokitazawa SHELTER ngoài đời có đúng cầu thang dốc, bậc gạch và ánh đèn xanh đặc trưng làm nguyên mẫu cho STARRY.',
  },
  wikimediaQuery: 'Shimokitazawa Street Tokyo',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Shimokitazawa_Street_2015.jpg/960px-Shimokitazawa_Street_2015.jpg',
  hook: 'Khu phố của những tầng hầm livehouse nhỏ xíu, tiệm đĩa than cũ và các ban nhạc sinh viên ôm đàn guitar rảo bước mỗi tối.',
  culturalStory: 'Shimokitazawa là trái tim của văn hóa âm nhạc indie, sân khấu kịch nhỏ và thời trang second-hand tại Tokyo từ thập niên 70.',
  travelTip: 'Ghé các tiệm cà phê rang xay thủ công và dạo quanh khu quanh ga Shimokitazawa vào cuối tuần.',
  coordinates: { lat: 35.6616, lng: 139.6682 },
 },
 {
  id: 'tabi-akihabara-odaiba',
  name: 'Akihabara Electric Town & Odaiba',
  nameJa: '秋葉原・お台場',
  prefecture: 'Tokyo',
  region: 'Kanto',
  bestSeason: 'All Year / Night',
  atmosphere: ['Futuristic Tech', 'Otaku Hub', 'Neon Bay'],
  culturalTags: ['Electronics', 'Mecha', 'Arcades'],
  visualAffinities: ['style_mecha_scifi', 'style_cyberpunk_neon', 'style_3d_cgi', 'tone_neon'],
  animeDNAHints: ['Mecha', 'Sci-Fi', 'Video Game', 'Otaku Culture', 'Time Travel'],
  animeParallels: ['Steins;Gate', 'Gundam (Odaiba)', 'Love Live!'],
  sceneConnection: {
   animeTitle: 'Steins;Gate — Radio Kaikan & Phố Chuo-dori',
   sceneDescription: 'Cảnh cỗ máy thời gian đâm thẳng vào tầng trên tòa nhà Radio Kaikan giữa mùa hè ngột ngạt tại Akihabara.',
   realLifeNote: 'Tòa nhà Akihabara Radio Kaikan mới, ga Akihabara Electric Town Exit và Đền Kanda Myojin vẫn là tuyến đi bộ chuẩn của fan Steins;Gate.',
  },
  wikimediaQuery: 'Akihabara Electric Town night',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Sotokanda%2C_Akihabara_Electric_Town_at_night_20231114.png/960px-Sotokanda%2C_Akihabara_Electric_Town_at_night_20231114.png',
  hook: 'Từ khu chợ linh kiện điện tử hậu chiến đến thánh địa công nghệ, mô hình mecha khổng lồ và ánh đèn LED rực rỡ bên vịnh Tokyo.',
  culturalStory: 'Akihabara khởi nguồn từ chợ đen radio năm 1945 rồi tiến hóa thành thủ phủ văn hóa anime/game toàn cầu.',
  travelTip: 'Kết hợp thăm Radio Kaikan ở Akihabara buổi chiều và ngắm tượng Gundam Unicorn ở Odaiba lúc lên đèn.',
  coordinates: { lat: 35.6984, lng: 139.7731 },
 },
 {
  id: 'tabi-kurashiki-bikan',
  name: 'Khu phố lịch sử Kurashiki Bikan',
  nameJa: '倉敷美観地区',
  prefecture: 'Okayama',
  region: 'Chugoku',
  bestSeason: 'Spring / Autumn',
  atmosphere: ['Retro Canal', 'Taisho Elegance', 'Peaceful'],
  culturalTags: ['Canal Town', 'Denim Craft', 'Art Museum'],
  visualAffinities: ['style_retro_cel', 'style_painterly_watercolor', 'era_1980s', 'era_1990s'],
  animeDNAHints: ['Historical', 'Drama', 'Romance', 'Iyashikei'],
  animeParallels: ['Violet Evergarden vibes', 'Demon Slayer (Taisho)', 'Aria'],
  sceneConnection: {
   animeTitle: 'Violet Evergarden & Aria (Phố kênh đào cổ điển)',
   sceneDescription: 'Những buổi chiều ánh nắng dịu rọi xuống dòng kênh phẳng lặng và dãy nhà kho tường trắng gợi nhớ không khí thư tay thời đầu thế kỷ 20.',
   realLifeNote: 'Khu bảo tồn Kurashiki Bikan giữ nguyên hệ thống kênh đào thương gia từ thời Edo với hàng liễu rủ hai bên bờ.',
  },
  wikimediaQuery: 'Kurashiki Bikan historical quarter',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/Kurashiki_Bikan_historical_quarter_2.jpg/960px-Kurashiki_Bikan_historical_quarter_2.jpg',
  hook: 'Những hàng liễu rủ soi bóng xuống dòng kênh đá trắng thời Edo, nơi những chiếc thuyền gỗ lững lờ trôi qua kho hàng tường đen.',
  culturalStory: 'Kurashiki là một trong số hiếm hoi khu phố thương nhân thế kỷ 17 còn nguyên vẹn, kết hợp bảo tàng nghệ thuật phương Tây đầu tiên của Nhật.',
  travelTip: 'Thử đi thuyền trên kênh Kurashiki vào buổi sáng sớm khi phố chưa đông khách.',
  coordinates: { lat: 34.5955, lng: 133.7717 },
 },
 {
  id: 'tabi-naoshima',
  name: 'Đảo Nghệ Thuật Naoshima',
  nameJa: '直島',
  prefecture: 'Kagawa',
  region: 'Shikoku',
  bestSeason: 'Spring / Autumn',
  atmosphere: ['Surreal Minimalist', 'Avant-Garde', 'Inland Sea'],
  culturalTags: ['Contemporary Art', 'Architecture', 'Island Bike'],
  visualAffinities: ['style_surreal_avantgarde', 'style_minimalist_flat', 'palette_monochrome'],
  animeDNAHints: ['Avant Garde', 'Psychological', 'Surreal', 'Drama'],
  animeParallels: ['Tatami Galaxy', 'Mononoke', 'Sonny Boy'],
  sceneConnection: {
   animeTitle: 'Sonny Boy & The Tatami Galaxy (Không gian siêu thực)',
   sceneDescription: 'Những khung hình kiến trúc tối giản trôi dạt giữa biển trời tĩnh lặng gợi cảm giác cô độc và triết lý của các tác phẩm avant-garde.',
   realLifeNote: 'Bến cảng Miyanoura và bảo tàng Chichu Art Museum ngầm dưới lòng đất của Tadao Ando tạo nên trải nghiệm thị giác siêu thực ngoài đời thật.',
  },
  wikimediaQuery: 'Naoshima pumpkin',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/With_Pumpkin_%287046726329%29.jpg/960px-With_Pumpkin_%287046726329%29.jpg',
  hook: 'Hòn đảo nhỏ giữa biển nội địa Seto nơi bảo tàng bê tông trần của Tadao Ando ẩn mình dưới lòng đất cùng quả bí ngô chấm bi của Yayoi Kusama.',
  culturalStory: 'Từ một đảo công nghiệp suy thoái, Naoshima hồi sinh thành thánh địa nghệ thuật đương đại nổi tiếng nhất châu Á.',
  travelTip: 'Thuê xe đạp điện tại cảng Miyanoura để chạy vòng quanh đảo trong một ngày.',
  coordinates: { lat: 34.4596, lng: 133.9958 },
 },
 {
  id: 'tabi-otaru-canal',
  name: 'Kênh đào tuyết Otaru (Hokkaido)',
  nameJa: '小樽運河',
  prefecture: 'Hokkaido',
  region: 'Hokkaido',
  bestSeason: 'Winter (February)',
  atmosphere: ['Winter Nostalgia', 'Gaslight Snow', 'Melancholic'],
  culturalTags: ['Glasscraft', 'Music Box', 'Snow Lanterns'],
  visualAffinities: ['style_pastel_dreamy', 'tone_cool', 'palette_muted', 'lighting_dark_noir'],
  animeDNAHints: ['Romance', 'Drama', 'Mystery', 'Iyashikei', 'Historical'],
  animeParallels: ['Erased (Hokkaido)', 'Golden Kamuy', 'Love Letter'],
  sceneConnection: {
   animeTitle: 'Boku dake ga Inai Machi (Erased) & Love Letter',
   sceneDescription: 'Những buổi tối tuyết rơi dày bên hàng đèn đường vàng ấm ở Hokkaido — bối cảnh gắn liền với ký ức tuổi thơ và những bí mật chưa giải.',
   realLifeNote: 'Kênh đào Otaru dài 1,1 km với dãy kho gạch cũ bên bờ nước là biểu tượng mùa đông kinh điển của vùng Hokkaido.',
  },
  wikimediaQuery: 'Otaru Canal',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/Otaru_Canal_HDR1.jpg/960px-Otaru_Canal_HDR1.jpg',
  hook: 'Hàng đèn khí gas cổ điển thắp sáng dọc kênh đá phủ tuyết trắng xóa bên những xưởng thủy tinh và hộp nhạc ngân vang.',
  culturalStory: 'Thành phố cảng đầu thế kỷ 20 của Hokkaido lưu giữ nét giao thoa kiến trúc đá phương Tây và văn hóa thủ công phương Bắc.',
  travelTip: 'Tháng 2 có lễ hội Yuki Akari no Michi với hàng ngàn ngọn nến trong tuyết dọc kênh đào.',
  coordinates: { lat: 43.1996, lng: 141.0017 },
 },
 {
  id: 'tabi-kawagoe',
  name: 'Kawagoe "Tiểu Edo" (Little Edo)',
  nameJa: '川越・蔵造りの町並み',
  prefecture: 'Saitama',
  region: 'Kanto',
  bestSeason: 'Spring / Autumn',
  atmosphere: ['Edo Nostalgia', 'Warm Lantern', 'Folklore'],
  culturalTags: ['Kurazukuri', 'Bell Tower', 'Traditional Sweets'],
  visualAffinities: ['style_warm_nostalgic', 'tone_warm', 'style_retro_cel'],
  animeDNAHints: ['Romance', 'Supernatural', 'Slice of Life', 'School', 'Historical'],
  animeParallels: ['Tsuki ga Kirei', 'Kamisama Kiss'],
  sceneConnection: {
   animeTitle: 'Tsuki ga Kirei (As the Moon, So Beautiful)',
   sceneDescription: 'Những buổi hẹn hò ngập ngừng của Kotaro và Akane dưới tháp chuông Toki no Kane, cầu Shingashi và lễ hội đền Hikawa.',
   realLifeNote: 'Đền Kawagoe Hikawa với đường hầm thẻ gỗ ema và tháp chuông Toki no Kane ngoài đời giữ nguyên bầu không khí trong sáng của phim.',
  },
  wikimediaQuery: 'Kawagoe Toki no Kane',
  hook: 'Chỉ cách Tokyo 30 phút tàu, tháp chuông gỗ Toki no Kane vẫn ngân vang 4 lần mỗi ngày giữa dãy nhà kho tường đất đen thế kỷ 19.',
  culturalStory: 'Kawagoe bảo tồn gần như nguyên vẹn phố thương gia thời Edo cùng con hẻm kẹo truyền thống Kashiya Yokocho.',
  travelTip: 'Mặc yukata dạo phố buổi chiều và thử khoai lang nướng đặc sản vùng Kawagoe.',
  coordinates: { lat: 35.9235, lng: 139.4832 },
 },
 {
  id: 'tabi-kawaguchiko-fuji',
  name: 'Hồ Kawaguchiko & Rừng Thông Núi Phú Sĩ',
  nameJa: '河口湖・富士山',
  prefecture: 'Yamanashi',
  region: 'Chubu',
  bestSeason: 'Autumn / Winter Dawn',
  atmosphere: ['Campfire Peace', 'Majestic Peak', 'Crisp Air'],
  culturalTags: ['Camping', 'Onsen', 'Mount Fuji'],
  visualAffinities: ['style_cinematic_atmospheric', 'style_warm_nostalgic', 'lighting_bright_airy'],
  animeDNAHints: ['Iyashikei', 'Slice of Life', 'CGDCT', 'Adventure'],
  animeParallels: ['Laid-Back Camp (Yuru Camp)', 'Encouragement of Climb'],
  sceneConnection: {
   animeTitle: 'Yuru Camp (Laid-Back Camp)',
   sceneDescription: 'Cảnh Rin và Nadeshiko quây quần bên nồi lẩu nóng hổi trước khu cắm trại hồ Motosu & Kawaguchiko khi bình minh hồng rọi lên đỉnh Phú Sĩ.',
   realLifeNote: 'Bờ bắc hồ Kawaguchiko và khu cắm trại Kouan (hồ Motosu) chính là góc nhìn trên tờ tiền 1.000 yên ngoài đời thật.',
  },
  wikimediaQuery: 'Lake Kawaguchi Mount Fuji',
  fallbackImageUrl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/KawaguchiKo.jpg/960px-KawaguchiKo.jpg',
  hook: 'Buổi sáng se lạnh bên bếp lửa trại nhìn mặt hồ phẳng lặng phản chiếu đỉnh Phú Sĩ phủ tuyết trắng trong ánh bình minh.',
  culturalStory: 'Vùng Ngũ Hồ Phú Sĩ là nơi văn hóa cắm trại mùa đông, tắm suối khoáng onsen và ngắm núi thiêng giao hòa.',
  travelTip: 'Dậy trước 6:00 sáng ngắm "Phú Sĩ ngược" soi bóng trên mặt hồ Kawaguchiko khi trời lặng gió.',
  coordinates: { lat: 35.5171, lng: 138.7518 },
 },
];

const tabiImageCache = new Map<string, string | null>();

async function resolveSpotImages(spots: SeedSpot[]): Promise<void> {
 const pending = spots.filter(s => !tabiImageCache.has(s.id)).slice(0, 8);
 if (!pending.length) return;
 await Promise.allSettled(
  pending.map(async s => {
   const ctrl = new AbortController();
   const timer = setTimeout(() => ctrl.abort(), 2800);
   try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(s.wikimediaQuery)}&gsrlimit=1&prop=imageinfo&iiprop=url&iiurlwidth=960&format=json`;
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error('wikimedia err');
    const json = await res.json() as { query?: { pages?: Record<string, { imageinfo?: Array<{ thumburl?: string; url?: string }> }> } };
    const pages = json?.query?.pages ? Object.values(json.query.pages) : [];
    const img = pages[0]?.imageinfo?.[0]?.thumburl || pages[0]?.imageinfo?.[0]?.url || s.fallbackImageUrl || null;
    tabiImageCache.set(s.id, img);
   } catch {
    if (s.fallbackImageUrl) tabiImageCache.set(s.id, s.fallbackImageUrl);
   } finally {
    clearTimeout(timer);
   }
  }),
 );
}

export function buildTabiMapUrls(lat: number, lng: number, name: string, prefecture: string): {
 mapsUrl: string;
 streetViewUrl: string;
 streetViewEmbedUrl: string;
 mapEmbedUrl: string;
} {
 const coord = `${lat.toFixed(6)},${lng.toFixed(6)}`;
 return {
  mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${prefecture} Japan`)}`,
  streetViewUrl: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${coord}`,
  streetViewEmbedUrl: `https://maps.google.com/maps?q=&layer=c&cbll=${coord}&cbp=11,0,0,0,0&output=svembed`,
  mapEmbedUrl: `https://maps.google.com/maps?q=${coord}&z=16&output=embed`,
 };
}

export async function buildTabiBridge(input: {
 topGenres: string[];
 topThemes: string[];
 topVisual: string[];
 feedback: DomainFeedbackRow[];
}): Promise<TabiBridgeResponse> {
 const latest = new Map<string, DomainFeedbackRow>();
 for (const f of input.feedback) {
  latest.delete(f.itemId);
  latest.set(f.itemId, f);
 }
 const aW = new Map<string, number>(), rW = new Map<string, number>(), sW = new Map<string, number>();
 const aC = new Map<string, number>(), rC = new Map<string, number>(), sC = new Map<string, number>();
 const bump = (map: Map<string, number>, cnt: Map<string, number>, k: string, v: number) => {
  map.set(k, (map.get(k) ?? 0) + v);
  if (v > 0) cnt.set(k, (cnt.get(k) ?? 0) + 1);
 };
 let wants = 0, passes = 0, visited = 0;
 const saved: TabiBridgeResponse['saved'] = [];
 for (const fb of latest.values()) {
  if (fb.action === 'want') wants++;
  else if (fb.action === 'pass') passes++;
  else visited++;
  const delta = fb.action === 'want' ? 1.25 : fb.action === 'visited' ? 0.65 : -0.9;
  const spot = TABI_CATALOG.find(x => x.id === fb.itemId);
  if (spot) {
   for (const a of spot.atmosphere) bump(aW, aC, a, delta);
   bump(rW, rC, spot.region, delta);
   bump(sW, sC, spot.bestSeason, delta * 0.7);
  }
  if (fb.action === 'want' || fb.action === 'visited') {
   saved.unshift({ id: fb.itemId, action: fb.action as TabiAction, name: fb.title, prefecture: fb.meta?.prefecture || spot?.prefecture || 'Japan', atmosphere: spot?.atmosphere || fb.tags });
  }
 }

 const visualSet = new Set(input.topVisual.map(s => s.toLowerCase()));
 const animeTagSet = new Set([...input.topGenres, ...input.topThemes].map(s => s.toLowerCase()));

 const scored = TABI_CATALOG.map(spot => {
  const visHits = spot.visualAffinities.filter(v => visualSet.has(v.toLowerCase()));
  const dnaHits = spot.animeDNAHints.filter(d => animeTagSet.has(d.toLowerCase()));
  const visScore = Math.min(1, visHits.length / 2);
  const dnaScore = Math.min(1, dnaHits.length / 2.5);
  const fbDelta =
   (spot.atmosphere.reduce((s, a) => s + (aW.get(a) ?? 0), 0) * 0.08) +
   ((rW.get(spot.region) ?? 0) * 0.06);

  const matchScore = Math.max(64, Math.min(99, Math.round((0.52 * dnaScore + 0.48 * visScore + fbDelta) * 100)));
  const matchedSignals = [...visHits.map(formatVisualStyleTag), ...dnaHits].filter((v, i, a) => a.indexOf(v) === i).slice(0, 5);
  const explanation = matchedSignals.length
   ? `Visual-to-Place Bridge: không gian ${spot.atmosphere.slice(0, 2).join(' · ')} tại ${spot.prefecture} khớp trực tiếp với gu ${matchedSignals.slice(0, 3).join(' · ')}.`
   : `Điểm đến văn hóa Nhật Bản (${spot.prefecture} · ${spot.region}) mang không khí ${spot.atmosphere[0]}.`;

  return { spot, matchScore, matchedSignals, explanation };
 }).sort((a, b) => b.matchScore - a.matchScore);

 await resolveSpotImages(scored.map(x => x.spot));

 const allSpots: TabiSpot[] = scored.map(({ spot, matchScore, matchedSignals, explanation }) => {
  const mapLinks = buildTabiMapUrls(spot.coordinates.lat, spot.coordinates.lng, spot.name, spot.prefecture);
  return {
   id: spot.id,
   name: spot.name,
   nameJa: spot.nameJa,
   prefecture: spot.prefecture,
   region: spot.region,
   bestSeason: spot.bestSeason,
   atmosphere: spot.atmosphere,
   culturalTags: spot.culturalTags,
   visualAffinities: spot.visualAffinities,
   animeParallels: spot.animeParallels,
   sceneConnection: spot.sceneConnection,
   imageUrl: tabiImageCache.get(spot.id) ?? spot.fallbackImageUrl ?? null,
   hook: spot.hook,
   culturalStory: spot.culturalStory,
   travelTip: spot.travelTip,
   ...mapLinks,
   coordinates: spot.coordinates,
   matchScore,
   matchedSignals,
   explanation,
  };
 });

 const deck = allSpots.filter(s => !latest.has(s.id));
 const toAxes = (m: Map<string, number>, c: Map<string, number>, limit: number): YomiRadarAxis[] =>
  [...m.entries()].filter(([, v]) => v > 0.05).map(([name, score]) => ({ name, score: Number(score.toFixed(2)), count: c.get(name) ?? 0 })).sort((a, b) => b.score - a.score).slice(0, limit);

 return {
  source: 'curated-cultural-graph',
  dna: { topGenres: input.topGenres.slice(0, 6), topThemes: input.topThemes.slice(0, 6), topVisual: input.topVisual.slice(0, 5) },
  feedbackStats: { wants, passes, visited, total: input.feedback.length },
  radar: { atmospheres: toAxes(aW, aC, 8), regions: toAxes(rW, rC, 6), seasons: toAxes(sW, sC, 5) },
  deck,
  allSpots,
  saved,
 };
}
