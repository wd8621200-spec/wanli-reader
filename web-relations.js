// Checked 2026-12-08. Background relations have no death, dismissal or succession outcomes.
// Both endpoints must have appeared before a background relation can be displayed.
window.WEB_RELATIONS = [
 ['jiajing','longqing','父子','隆庆是嘉靖的儿子。','https://www.dpm.org.cn/court/lineage/226264.html','故宫博物院 · 隆庆皇帝'],
 ['jiajing','wanli','祖孙','依据嘉靖、隆庆与万历的世系整理：嘉靖是万历的祖父。','https://www.dpm.org.cn/court/lineage/226264.html','故宫博物院 · 隆庆皇帝（结合万历条目及已读正文）'],
 ['hongzhi','zhengde','父子','弘治是正德的父亲。','https://www.dpm.org.cn/court/lineage/226241.html','故宫博物院 · 嘉靖皇帝（大礼议相关说明）'],
 ['zhengde','jiajing','堂兄弟','正德与嘉靖为堂兄弟。','https://www.dpm.org.cn/court/lineage/226241.html','故宫博物院 · 嘉靖皇帝'],
 ['longqing','rensheng','帝后','仁圣皇太后陈氏是隆庆的皇后。','https://www.dpm.org.cn/court/figure/103966.html','故宫博物院 · 明穆宗孝安皇后'],
 ['longqing','cisheng','帝妃','慈圣皇太后李氏曾为隆庆的贵妃。','https://www.dpm.org.cn/Uploads/File/2019/12/04/u5de7be1394ec1.pdf','故宫博物院 · 明朝的太后们'],
 ['wanli','gong','帝妃','恭妃王氏是万历的妃子。','https://www.dpm.org.cn/Uploads/pdf/1602/T00038_00.pdf','故宫博物院 · 皇贵妃王氏圹志研究'],
 ['wanli','zheng','帝妃','郑贵妃是万历的妃子。','https://www.dpm.org.cn/lemmas/241455.html','故宫博物院 · 郑贵妃'],
 ['wanli','feng','帝王与近侍','冯保是万历内廷的重要宦官。','https://www.dpm.org.cn/court/talk/248914.html','故宫博物院 · 万历初期宫廷财政视角下的张居正改革'],
 ['longqing','gao','君臣','高拱担任隆庆朝内阁大学士。','https://www.dpm.org.cn/court/lineage/226264.html','故宫博物院 · 隆庆皇帝'],
 ['cisheng','zhang','支持辅政','慈圣皇太后支持张居正辅政。','https://www.dpm.org.cn/court/lineage/226265.html','故宫博物院 · 万历皇帝','慈圣太后对张先生也是言听计从'],
 ['longqing','zhang','君臣','张居正曾任隆庆朝内阁大学士。','https://www.dpm.org.cn/court/lineage/226264.html','故宫博物院 · 隆庆皇帝'],
 ['wanli','gao','君臣','高拱也是万历即位之初的阁臣。','https://www.dpm.org.cn/Uploads/File/2020/03/26/u5e7c1dcc25d33.pdf','故宫学刊 · 张居正奔丧之旅研究'],
 ['gao','zhang','内阁同僚','高拱与张居正曾在内阁共事。','https://www.dpm.org.cn/Uploads/File/pdf/c9/79/f3/c979f32734e038316398b2bb66fa5d1c.pdf','故宫博物院 · 张居正与冯保'],
 ['jiajing','gao','君臣','高拱在嘉靖朝已担任官职并进入内阁。','https://www.dpm.org.cn/court/lineage/226264.html','故宫博物院 · 隆庆皇帝（高拱条目）'],
 ['wanli','zhang','君臣与师生','张居正辅佐万历，也指导其经史学习。','https://www.dpm.org.cn/court/lineage/226265.html','故宫博物院 · 万历皇帝'],
 ['wanli','changluo','父子','朱常洛是万历的皇长子。','https://www.dpm.org.cn/Uploads/pdf/1602/T00038_00.pdf','故宫博物院 · 皇贵妃王氏圹志研究'],
 ['gong','changluo','母子','恭妃王氏是朱常洛的母亲。','https://www.dpm.org.cn/Uploads/pdf/1602/T00038_00.pdf','故宫博物院 · 皇贵妃王氏圹志研究'],
 ['zheng','changxun','母子','郑贵妃是朱常洵的母亲。','https://www.dpm.org.cn/lemmas/241455.html','故宫博物院 · 郑贵妃'],
 ['wanli','shen','君臣','申时行在万历朝担任内阁大学士。','https://www.dpm.org.cn/lemmas/245028.html','故宫博物院 · 申时行'],
 ['zhang','shen','赏识提携','张居正赏识申时行的文才。','https://www.dpm.org.cn/lemmas/245028.html','故宫博物院 · 申时行'],
 ['zhang','qi','支持军务','张居正支持戚继光的军事事务。','https://www.cssn.cn/lsx/202304/t20230404_5617894.shtml','中国社会科学网 · 从社会群体视角透视张居正改革'],
 ['zhang','tan','军务合作','谭纶参与张居正所倚重的边防事务。','https://www.cssn.cn/lsx/202304/t20230404_5617894.shtml','中国社会科学网 · 从社会群体视角透视张居正改革'],
 ['zhang','lcr','军务合作','李成梁是张居正边防事务的重要任用对象。','https://www.cssn.cn/lsx/202304/t20230404_5617894.shtml','中国社会科学网 · 从社会群体视角透视张居正改革'],
 ['zhang','pan','治河合作','潘季驯参与张居正时期的漕河治理事务。','https://www.cssn.cn/lsx/202304/t20230404_5617894.shtml','中国社会科学网 · 从社会群体视角透视张居正改革'],
 ['zhang','geng','政务合作','耿定向是张居正推行政务所任用的官员之一。','https://www.cssn.cn/lsx/202304/t20230404_5617894.shtml','中国社会科学网 · 从社会群体视角透视张居正改革']
].map(([a,b,label,explain,source,sourceTitle,unlockNeedle])=>({a,b,label,explain,source,sourceTitle,unlockNeedle,origin:'web',checkedAt:'2026-12-08'}));

// PRIORITY_RELATIONS_20261212
window.WEB_RELATIONS = window.WEB_RELATIONS.concat([
  {
    "a": "yanjun",
    "b": "wanggen",
    "label": "学派传承（隔代）",
    "explain": "《明史》记王艮传徐樾，徐樾再传颜钧；为隔代学派传承，不标作两人直接师徒。",
    "source": "https://www.shidianguji.com/zh/book/LS0024/chapter/LS0024_1641",
    "sourceTitle": "《明史》卷283 · 王畿、王艮及阳明后学",
    "unlockNeedle": "王艮是泰州学派的创始人，也是王阳明的信徒",
    "origin": "web",
    "checkedAt": "2026-12-12",
    "batch": "PRIORITY_RELATIONS_20261212",
    "searchFile": "priority-graph-20261212-search-9.txt",
    "verification": "书内人物及学派身份、网络传承链分别核对",
    "verificationNote": "正文第315页核对颜钧即颜山农，第321页核对王艮学派身份；隔代传承链来自《明史》，不是正文直接陈述。"
  }
]);
