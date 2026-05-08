"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useAnimation, useInView } from "framer-motion";
import { useRef } from "react";
import {
  Terminal,
  Zap,
  ChevronRight,
  Radio,
  Cpu,
  Globe,
  ArrowRight,
} from "lucide-react";

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.3,
    },
  },
};

const charVariants = {
  hidden: { opacity: 0, y: 20, filter: "blur(8px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { type: "spring" as const, damping: 12, stiffness: 100 },
  },
};

const fadeUpVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] },
  },
};

const bentoContainerVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.15, delayChildren: 0.1 },
  },
};

const bentoItemVariants = {
  hidden: { opacity: 0, y: 40, scale: 0.96 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] },
  },
};

function TypewriterTitle({ text }: { text: string }) {
  const chars = text.split("");
  return (
    <motion.h1
      className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black tracking-tight leading-[1.1]"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {chars.map((ch, i) => (
        <motion.span
          key={i}
          variants={charVariants}
          className="inline-block text-transparent bg-clip-text bg-gradient-to-r from-green-400 via-emerald-400 to-emerald-600"
          style={{ whiteSpace: ch === " " ? "pre" : undefined }}
        >
          {ch === " " ? " " : ch}
        </motion.span>
      ))}
    </motion.h1>
  );
}

function PerspectiveGrid() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">

      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
          animation: "gridMove 20s linear infinite",
        }}
      />

      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          background:
            "conic-gradient(from 180deg at 50% 50%, transparent 0deg, rgba(0,255,136,0.15) 60deg, transparent 120deg, rgba(0,255,136,0.15) 180deg, transparent 240deg, rgba(0,255,136,0.15) 300deg, transparent 360deg)",
        }}
      />

      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full opacity-[0.06]"
        style={{
          background:
            "radial-gradient(circle, rgba(0,255,136,0.4) 0%, transparent 70%)",
        }}
      />
    </div>
  );
}

function StatusBadge() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, duration: 0.6 }}
      className="inline-flex items-center gap-2.5 rounded-full border border-yellow-500/30 bg-yellow-500/10 px-4 py-1.5 backdrop-blur-sm"
    >
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-yellow-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-yellow-400" />
      </span>
      <span className="text-xs font-mono tracking-widest text-yellow-500 uppercase">
        VISION LLM ACTIVE | 全域实景微循环推演中枢已就绪
      </span>
    </motion.div>
  );
}

function TopNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6 }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-neutral-950/80 backdrop-blur-xl border-b border-white/5"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-sm border border-radar-green/30 bg-radar-green/10 group-hover:bg-radar-green/20 transition-colors">
            <Terminal className="h-4 w-4 text-radar-green" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-wider text-tactical-highlight">
              数脉交管
            </div>
            <div className="text-[9px] uppercase tracking-widest text-tactical-text/60">
              Shumai Traffic Command
            </div>
          </div>
        </Link>

        <div className="hidden md:flex items-center gap-6">
          <a
            href="#capabilities"
            className="text-[11px] font-medium tracking-wider text-tactical-text hover:text-tactical-highlight transition-colors"
          >
            核心能力
          </a>
          <a
            href="#ecosystem"
            className="text-[11px] font-medium tracking-wider text-tactical-text hover:text-tactical-highlight transition-colors"
          >
            开放生态
          </a>
          <Link
            href="/console"
            className="flex items-center gap-1.5 rounded-sm border border-radar-green/30 bg-radar-green/5 px-3 py-1.5 text-[11px] font-bold tracking-wider text-radar-green transition-all hover:border-radar-green/60 hover:bg-radar-green/10"
          >
            <Cpu className="h-3 w-3" />
            开发者控制台
          </Link>
        </div>
      </div>
    </motion.header>
  );
}

function CodeCard() {
  const code = `POST /api/v1/diagnose
Content-Type: application/json
Authorization: Bearer sk-shumai-***

{
  "imageUrl": "https:
  "location": "中山大道-解放路口",
  "engine": "pro",
  "exif": {
    "lat": 30.5928,
    "lon": 114.3055,
    "timestamp": "2026-04-30T14:22:00Z"
  }
}`;

  return (
    <motion.div
      variants={bentoItemVariants}
      className="relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.08] backdrop-blur-md p-5 hover:border-green-500/40 transition-colors duration-500 group"
    >
      <div className="flex items-center gap-2 mb-4">
        <div className="flex gap-1.5">
          <div className="h-3 w-3 rounded-full bg-red-500/80" />
          <div className="h-3 w-3 rounded-full bg-yellow-500/80" />
          <div className="h-3 w-3 rounded-full bg-green-500/80" />
        </div>
        <span className="text-[10px] font-mono text-tactical-text/40 ml-2">
          bash — request.sh
        </span>
      </div>
      <pre className="font-mono text-[11px] leading-relaxed text-green-400/90 overflow-x-auto">
        <code>{code}</code>
      </pre>
      <div className="absolute inset-0 bg-gradient-to-tr from-green-500/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
    </motion.div>
  );
}

export default function HomePage() {
  const bentoRef = useRef(null);
  const bentoInView = useInView(bentoRef, { once: true, margin: "-100px" });
  const bentoControls = useAnimation();

  useEffect(() => {
    if (bentoInView) bentoControls.start("visible");
  }, [bentoInView, bentoControls]);

  return (
    <div className="min-h-screen bg-neutral-950 text-tactical-highlight relative overflow-x-hidden">

      <style jsx global>{`
        @keyframes gridMove {
          0% {
            transform: translateY(0);
          }
          100% {
            transform: translateY(60px);
          }
        }
      `}</style>

      <TopNav />

      <PerspectiveGrid />

      <section className="relative z-10 flex flex-col items-center justify-center min-h-screen px-4 text-center">
        <div className="max-w-5xl mx-auto">

          <div className="mb-8">
            <StatusBadge />
          </div>

          <TypewriterTitle text="感知物理边界，推演微观战局" />

          <motion.p
            variants={fadeUpVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.8 }}
            className="mt-6 text-base sm:text-lg md:text-xl text-neutral-400 font-light tracking-wide max-w-3xl mx-auto leading-relaxed"
          >
            基于实景视觉大模型的城市微循环拥堵态势感知与决策引擎
          </motion.p>

          <motion.div
            variants={fadeUpVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: 1.2 }}
            className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
          >

            <Link
              href="/command"
              className="group relative flex items-center gap-2.5 rounded-lg bg-radar-green/10 border border-radar-green/40 px-7 py-3.5 text-sm font-bold tracking-wider text-radar-green transition-all hover:bg-radar-green/20 hover:border-radar-green/70 overflow-hidden"
            >

              <span className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-[radial-gradient(circle_at_center,rgba(0,255,136,0.25)_0%,transparent_70%)]" />
              <span className="absolute -inset-px rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-700 bg-[radial-gradient(circle_at_center,rgba(0,255,136,0.15)_0%,transparent_60%)]" />
              <Radio className="relative h-4 w-4" />
              <span className="relative">启动全局推演</span>
              <span className="relative text-[10px] opacity-60 font-mono">
                Command Console
              </span>
              <ChevronRight className="relative h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>

            <Link
              href="/console"
              className="group flex items-center gap-2.5 rounded-lg border border-tactical-border bg-white/[0.02] px-7 py-3.5 text-sm font-bold tracking-wider text-tactical-text transition-all hover:border-radar-green/40 hover:text-radar-green hover:bg-radar-green/5"
            >
              <Globe className="h-4 w-4 transition-colors" />
              <span>开发者网关</span>
              <span className="text-[10px] opacity-60 font-mono">Open API</span>
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.8, duration: 1 }}
            className="mt-20 flex flex-col items-center gap-2"
          >
            <span className="text-[10px] uppercase tracking-[0.3em] text-tactical-text/30">
              Scroll to Explore
            </span>
            <motion.div
              animate={{ y: [0, 6, 0] }}
              transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
              className="w-px h-8 bg-gradient-to-b from-tactical-text/30 to-transparent"
            />
          </motion.div>
        </div>
      </section>

      <section
        id="capabilities"
        ref={bentoRef}
        className="relative z-10 py-24 sm:py-32 px-4"
      >
        <div className="max-w-6xl mx-auto">

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="mb-12 text-center"
          >
            <div className="flex items-center justify-center gap-3 mb-4">
              <div className="h-px w-12 bg-gradient-to-r from-transparent to-tactical-border" />
              <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-tactical-text/50">
                Core Capabilities
              </span>
              <div className="h-px w-12 bg-gradient-to-l from-transparent to-tactical-border" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-tactical-highlight">
              核心战斗力矩阵
            </h2>
          </motion.div>

          <motion.div
            variants={bentoContainerVariants}
            initial="hidden"
            animate={bentoControls}
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >

            <motion.div
              variants={bentoItemVariants}
              className="md:col-span-2 relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.08] backdrop-blur-md p-6 sm:p-8 hover:border-green-500/40 transition-colors duration-500 group"
            >
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <Zap className="h-24 w-24 text-radar-green" />
              </div>
              <div className="relative z-10 max-w-2xl">
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex h-6 w-6 items-center justify-center rounded-sm border border-radar-green/30 bg-radar-green/10">
                    <Zap className="h-3.5 w-3.5 text-radar-green" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-radar-green">
                    Vision Intelligence
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-tactical-highlight mb-2 tracking-wide">
                  多模态深度推理
                </h3>
                <p className="text-sm text-tactical-text/80 leading-relaxed">
                  EXIF 时空融合与 BBox 战术锚点解析。基于 glm-4v-plus
                  的多模态深度推演引擎，支持实景图像的毫秒级语义分割、拥堵根因定位与次生风险链式推演，将路侧摄像头转化为数字化战术传感器。
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {["EXIF 时空融合", "BBox 锚点", "次生风险推演", "资源自动编排"].map(
                    (tag) => (
                      <span
                        key={tag}
                        className="rounded-sm border border-white/5 bg-white/[0.08] px-2 py-1 text-[10px] text-tactical-text/60 tracking-wider"
                      >
                        {tag}
                      </span>
                    )
                  )}
                </div>
              </div>
            </motion.div>

            <motion.div
              variants={bentoItemVariants}
              className="relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.08] backdrop-blur-md p-6 hover:border-green-500/40 transition-colors duration-500 group"
            >
              <div className="absolute bottom-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <Cpu className="h-20 w-20 text-radar-green" />
              </div>
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex h-6 w-6 items-center justify-center rounded-sm border border-radar-green/30 bg-radar-green/10">
                    <Cpu className="h-3.5 w-3.5 text-radar-green" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-radar-green">
                    Dual Engine
                  </span>
                </div>
                <h3 className="text-lg font-bold text-tactical-highlight mb-2 tracking-wide">
                  毫秒级态势感知
                </h3>
                <p className="text-sm text-tactical-text/80 leading-relaxed">
                  双引擎驱动架构：Vision-Turbo 面向实时路侧边缘计算，50ms
                  级首帧响应；Vision-Pro 面向城市核心区重大活动保障，支持高保真全域推理与战术决策自动生成。
                </p>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-sm border border-white/5 bg-white/[0.08] p-3">
                    <div className="text-lg font-bold text-radar-green font-mono">
                      50ms
                    </div>
                    <div className="text-[10px] text-tactical-text/50 mt-0.5">
                      Turbo 首帧响应
                    </div>
                  </div>
                  <div className="rounded-sm border border-white/5 bg-white/[0.08] p-3">
                    <div className="text-lg font-bold text-radar-green font-mono">
                      99.97%
                    </div>
                    <div className="text-[10px] text-tactical-text/50 mt-0.5">
                      服务可用性
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

            <CodeCard />
          </motion.div>
        </div>
      </section>

      <section id="ecosystem" className="relative z-10 py-24 px-4">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="max-w-4xl mx-auto text-center"
        >
          <div className="rounded-2xl border border-white/5 bg-white/[0.02] backdrop-blur-md p-8 sm:p-12">
            <div className="flex items-center justify-center gap-2 mb-4">
              <Globe className="h-5 w-5 text-radar-green" />
              <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-radar-green">
                BaaS Ecosystem
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-tactical-highlight mb-3 tracking-tight">
              BaaS 开放生态底座
            </h2>
            <p className="text-sm text-tactical-text/70 max-w-xl mx-auto leading-relaxed mb-8">
              提供标准化 RESTful API 与 API Key 鉴权体系，支持第三方交通管理平台、城市大脑系统与路侧边缘网关的无缝接入。一键生成密钥，分钟级完成集成。
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/console"
                className="group flex items-center gap-2 rounded-lg bg-radar-green/10 border border-radar-green/40 px-6 py-3 text-sm font-bold tracking-wider text-radar-green transition-all hover:bg-radar-green/20"
              >
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                进入开发者控制台
              </Link>
              <Link
                href="/docs"
                className="text-[11px] text-tactical-text/50 hover:text-tactical-text transition-colors underline underline-offset-4"
              >
                阅读 API 文档
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      <footer className="relative z-10 border-t border-white/5 bg-neutral-950/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-6 w-6 items-center justify-center rounded-sm border border-radar-green/30 bg-radar-green/10">
              <Terminal className="h-3 w-3 text-radar-green" />
            </div>
            <span className="text-[11px] font-bold tracking-wider text-tactical-highlight">
              数脉交管
            </span>
            <span className="text-[10px] text-tactical-text/30">
              · 挑战杯备赛项目
            </span>
          </div>
          <div className="flex items-center gap-6">
            <span className="text-[10px] text-tactical-text/30 font-mono">
              SYS.VER 3.1.0-SAAS | DQN | Prophet
            </span>
            <span className="text-[10px] text-tactical-text/30">
              MODEL: VISION-LLM-v3 | RL-625 | Multi-Source
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
