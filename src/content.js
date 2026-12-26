/**
 * ============================================================
 *  博客内容配置 —— 只改这一个文件即可
 * ============================================================
 *
 *  · site     站点名称、作者、简介、社交链接
 *  · pages    首页 / 关于 的正文（Markdown）
 *  · links    友链列表（卡片形式）
 *  · projects 作品列表
 *  · posts    文章放在 src/posts/ 目录，每篇一个 .md 文件
 *
 *  本站为纯中文博客。
 * ============================================================
 */

export const site = {
  url: 'https://flygeon.top',
  host: 'flygeon.top',
  title: 'Flygeonの小站',
  brand: 'Flygeonの小站',
  author: 'Flygeon',
  description: 'Flygeon の个人博客：分享 Web 开发与自建项目（Vue 3 自建 SSG 博客、Cloudflare Workers 动态服务），也记录 Bangumi 追番、设计与日常碎碎念。',
  email: '',
  social: {
    github: 'https://github.com/Flygeon',
    twitter: 'https://space.bilibili.com/497846789',
  },
};

/** 首页 / 关于 的正文，支持 Markdown。 */
export const pages = {
  home: `# Flygeonの小站

音无结弦之时，悦动天使之心；立于浮华之世，奏响天籁之音。

## 关于我

我是 Flygeon，一个对互联网充满好奇的人。在这里记录技术、折腾与生活。

## 社交

- GitHub：${site.social.github}
- Bilibili：${site.social.twitter}
`,
  about: `# 关于我

:spoiler[~~公的喵，目前居住在地球喵~~]

男 infp 来自安徽，目前高中在读，当然比较 fvv 就是了，社恐 desu

关于这个博客名字的由来，我基本全平台的名字会用 Flygeon，博客就延续了这个名字。

Flygeon 这个名字是由 Fly 和 pigeon 合成而来，因为我很鸽，再者飞鸽也是古代传递信息的工具，通过这个小网站，我希望能和互联网产生连结，或者尽我的能力来帮助别人，以及和同好一起学习交流。

关于游戏的话我基本都沾点，音游，单机，gal，网游都有涉及。玩得多点的话大概有舞萌DX、pjsk、邦多利、APEX 这些。单机比较喜欢 P5R 和东方夜雀食堂这俩。最喜欢的 gal 是近月少女的礼仪:spoiler[（~~我是露娜小姐的狗~~）]

## 关于博客

Fuwari 仓库 [Fuwari](https://github.com/saicaca/fuwari)。

:::repo saicaca/fuwari
:::

我的博客仓库 [Astro](https://github.com/Flygeon/Astro)。

:::repo Flygeon/Astro
:::
`,
};

/** 友链列表（卡片形式，头像 / 描述 / 链接）。 */
export const links = [
  {
    title: 'Flygeonの小站',
    imgurl: '/images/avatar.png',
    desc: '音无结弦之时，悦动天使之心； 立于浮华之世，奏响天籁之音。',
    siteurl: 'https://flygeon.top',
  },
  {
    title: '二叉树树',
    imgurl: 'https://q2.qlogo.cn/headimg_dl?dst_uin=2726730791&spec=0',
    desc: 'Protect What You Love.',
    siteurl: 'https://2x.nz',
  },
  {
    title: '二次元短文の小站',
    imgurl: 'https://543902.xyz/_astro/avatar.Bm6ATQHp_Z1g7TFh.webp',
    desc: '世界は大きい、君は行かなければならない',
    siteurl: 'https://543902.xyz',
  },
  {
    title: '年华',
    imgurl: 'https://q1.qlogo.cn/g?b=qq&nk=1323860289&s=640',
    desc: '分享生活和技术。',
    siteurl: 'https://blog.amamo.top',
  },
  {
    title: 'Ankyu',
    imgurl: 'https://blog.ankyu.top/assets/images/avatar.webp',
    desc: '欢迎来到安秋的博客Ankyu!',
    siteurl: 'https://blog.ankyu.top',
  },
  {
    title: "Silvaire's Blog",
    imgurl: 'https://wsrv.nl/?url=avatars.githubusercontent.com/u/184231508?s=400&u=0a370792ba6bbb95a04d309171b562bcd7283a0f&v=3',
    desc: 'Per Aspera Ad Astra',
    siteurl: 'https://silvaire.top/',
  },
];

/** 作品列表。图片路径放在 public/ 下，以 / 开头。 */
export const projects = [];
