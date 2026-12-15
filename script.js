/*
 * 재직 기간 (월 단위, 시작월·종료월 포함). end가 null이면 재직 중(이번 달까지).
 * 채용 사이트의 인증 경력과 같도록 회사별 개월 수를 그대로 더한다 (겹치는 달도 각각 셈).
 */
const CAREER_PERIODS = [
    ['2021-03', '2024-07'], // (주) 삼인시스템
    ['2024-08', '2026-03'], // (주) 도로시
    ['2026-03', null],      // (주) 엠플랜잇
];
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 회사별 재직 개월 수(시작월·종료월 포함)를 더한다. */
function careerMonths() {
    const today = new Date();
    const key = (y, m) => y * 12 + m;
    const thisMonth = key(today.getFullYear(), today.getMonth());

    return CAREER_PERIODS.reduce((sum, [start, end]) => {
        const [sy, sm] = start.split('-').map(Number);
        let to = thisMonth;
        if (end) {
            const [ey, em] = end.split('-').map(Number);
            to = Math.min(key(ey, em - 1), thisMonth);
        }
        return sum + Math.max(0, to - key(sy, sm - 1) + 1);
    }, 0);
}

function initTheme() {
    const root = document.documentElement;
    document.querySelectorAll('.theme-toggle').forEach(btn => {
        btn.addEventListener('click', () => {
            const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            root.setAttribute('data-theme', next);
            try { localStorage.setItem('theme', next); } catch (e) { /* storage unavailable */ }
        });
    });
}

function initProgress() {
    const bar = document.querySelector('.progress');
    if (!bar) return;
    let ticking = false;
    const update = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.setProperty('--p', max > 0 ? Math.min(window.scrollY / max, 1) : 0);
        ticking = false;
    };
    window.addEventListener('scroll', () => {
        if (!ticking) { requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    update();
}

function initStats() {
    const months = careerMonths();
    const year = document.getElementById('json-year');
    if (year) year.textContent = Math.floor(months / 12) + 1;

    const careerText = `${Math.floor(months / 12)}년 ${months % 12}개월`;
    document.querySelectorAll('[data-career="duration"]').forEach(el => { el.textContent = careerText; });
    document.querySelectorAll('[data-career="year"]').forEach(el => { el.textContent = `${Math.floor(months / 12) + 1}년차`; });

    const projects = document.querySelectorAll('.accordion-item, .project').length;
    const stat = document.getElementById('json-projects');
    if (stat && projects) stat.textContent = projects;
    document.querySelectorAll('[data-count="projects"]').forEach(el => { if (projects) el.textContent = projects; });

    const footerYear = document.getElementById('year');
    if (footerYear) footerYear.textContent = new Date().getFullYear();
}

/* $ curl ... 명령을 타이핑한 뒤 응답 줄을 순서대로 보여준다.
 * 타이핑은 화면 이동이 없어 '동작 줄이기' 설정에서도 유지한다 (위치 이동만 CSS에서 제거) */
function initTerminal() {
    const term = document.querySelector('.terminal');
    const typed = term?.querySelector('.typed');
    if (!term || !typed) return;

    const text = typed.dataset.text || typed.textContent;
    term.classList.add('typing');
    typed.textContent = '';
    let i = 0;
    const step = () => {
        typed.textContent = text.slice(0, ++i);
        if (i < text.length) {
            setTimeout(step, 28 + Math.random() * 40);
        } else {
            setTimeout(() => {
                term.classList.remove('typing');
                term.classList.add('done');
            }, 260);
        }
    };
    setTimeout(step, 700);
}

/* "기술: A, B, C" → 텍스트 목록 */
function initTechList() {
    document.querySelectorAll('.tech-summary').forEach(el => {
        const items = el.textContent.replace(/^\s*기술\s*:\s*/, '').split(/\s*,\s*/).map(s => s.trim()).filter(Boolean);
        if (!items.length) return;
        el.setAttribute('aria-label', `기술: ${items.join(', ')}`);
        el.textContent = '';
        items.forEach(name => {
            const t = document.createElement('span');
            t.className = 't';
            t.textContent = name;
            el.appendChild(t);
        });
    });
}

/* "[라벨] 설명" 형태의 업무 요약을 라벨 + 설명 두 칸으로 나눈다 */
function initJobTags() {
    document.querySelectorAll('.job-description > li').forEach(li => {
        const first = li.firstChild;
        if (!first || first.nodeType !== Node.TEXT_NODE) return;
        const m = first.textContent.match(/^\s*\[([^\]]+)\]\s*/);
        if (!m) return;
        first.textContent = first.textContent.slice(m[0].length);

        const body = document.createElement('span');
        while (li.firstChild) body.appendChild(li.firstChild);
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = m[1];
        li.append(tag, body);
        li.classList.add('has-tag');
    });
}

function normalizePeriod(raw) {
    const text = raw.replace(/^\s*\d+차\s*:\s*/, '').replace(/(\d{4})-(\d{2})/g, '$1.$2').trim();
    const [from, to] = text.split(/\s*~\s*/);
    return from && to && from === to ? from : text.replace(/\s*~\s*/, ' – ');
}

/* 소제목 바로 아래에 이어지는 문단들. "1차: ..."처럼 차수별로 여러 줄일 수 있다 */
function paragraphsAfter(h4) {
    const list = [];
    for (let el = h4.nextElementSibling; el && el.tagName === 'P'; el = el.nextElementSibling) list.push(el);
    return list;
}

/* "1차: 내용" → { phase: '1차', text: '내용' } */
function parsePhase(p) {
    const m = p.textContent.trim().match(/^(\d+차)\s*:\s*([\s\S]+)$/);
    return m ? { phase: m[1], text: m[2] } : { phase: '', text: p.textContent.trim() };
}

function teamRow(label, period, text) {
    const row = document.createElement('p');
    row.className = 'team-row';
    [['label', label], ['when', period], ['who', text]].forEach(([name, value]) => {
        if (!value) return;
        const el = document.createElement('span');
        el.className = name;
        el.textContent = value;
        row.appendChild(el);
    });
    return row;
}

/* 프로젝트 기간은 헤더 오른쪽으로, 팀 구성은 한 줄 메타로, 소제목 번호는 정리 */
function initProjectMeta() {
    document.querySelectorAll('.accordion-item').forEach(item => {
        const header = item.querySelector('.accordion-header');
        const content = item.querySelector('.accordion-content');
        if (!header || !content) return;

        let phases = [];

        content.querySelectorAll('h4').forEach(h4 => {
            const label = h4.textContent.trim();
            const lines = paragraphsAfter(h4);

            if (label === '프로젝트 기간' && lines.length) {
                const periods = lines.map(parsePhase);
                phases = periods.filter(p => p.phase).map(p => ({ phase: p.phase, period: normalizePeriod(p.text) }));
                const period = document.createElement('span');
                period.className = 'period';
                if (phases.length > 1) {
                    const from = phases[0].period.split(' – ')[0];
                    const to = phases[phases.length - 1].period.split(' – ').pop();
                    period.textContent = `${from} – ${to} (${phases.map(p => parseInt(p.phase, 10)).join('·')}차)`;
                } else {
                    period.textContent = normalizePeriod(lines[0].textContent);
                }
                header.insertBefore(period, header.querySelector('.icon'));
                h4.classList.add('meta-hidden');
                lines.forEach(p => p.classList.add('meta-hidden'));
                return;
            }

            if (label === '프로젝트 팀 구성' && lines.length) {
                const teams = lines.map(parsePhase);
                const box = document.createElement('div');
                box.className = 'team';
                // 차수마다 팀이 다르면 "차수 · 기간 · 팀"을 한 줄에 묶고, 팀이 같으면 기간만 따로 보여준다
                teams.forEach(({ phase, text }) => {
                    box.appendChild(teamRow(phase || 'TEAM', phases.find(p => p.phase === phase)?.period, text));
                });
                if (!teams.some(t => t.phase) && phases.length > 1) {
                    phases.forEach(p => box.appendChild(teamRow(p.phase, p.period)));
                }
                lines[0].before(box);
                lines.forEach(p => p.remove());
                h4.classList.add('meta-hidden');
                return;
            }

            const m = label.match(/^\[(\d+)\]\s*(.+)$/);
            if (m) {
                h4.textContent = '';
                const n = document.createElement('span');
                n.className = 'n';
                n.textContent = m[1].padStart(2, '0');
                h4.append(n, m[2].replace(/^프로젝트\s*/, ''));
            }
        });
    });
}

/* 회사별: 재직 중 표시, 프로젝트 수 */
function initExperienceMeta() {
    document.querySelectorAll('.experience-item').forEach(item => {
        const head = item.querySelector('.exp-head');
        const period = head?.querySelector('.exp-period');
        const projects = item.querySelectorAll('.accordion-item');
        const count = projects.length;

        // 최신 프로젝트가 위에 오므로 번호는 큰 수부터 01까지 내려간다
        item.style.counterReset = `project ${count + 1}`;
        projects.forEach(project => { project.style.counterIncrement = 'project -1'; });

        if (period && /현재/.test(period.textContent)) {
            const now = document.createElement('span');
            now.className = 'exp-now';
            now.textContent = 'NOW';
            period.appendChild(now);
        }
        if (head && count) {
            const meta = document.createElement('div');
            meta.className = 'exp-meta';
            meta.innerHTML = `projects <b>${String(count).padStart(2, '0')}</b>`;
            head.appendChild(meta);
        }
        const countEl = item.querySelector('.project-count');
        if (countEl && count) countEl.textContent = String(count).padStart(2, '0');
    });
}

function initAccordion() {
    const headers = document.querySelectorAll('.accordion-header');

    const setOpen = (header, open) => {
        const content = document.getElementById(header.dataset.target);
        if (!content) return;
        header.setAttribute('aria-expanded', String(open));
        header.closest('.accordion-item')?.classList.toggle('open', open);
        content.style.maxHeight = open ? content.scrollHeight + 'px' : null;
    };

    headers.forEach(header => {
        header.setAttribute('aria-controls', header.dataset.target);
        header.addEventListener('click', () => {
            const willOpen = header.getAttribute('aria-expanded') !== 'true';
            headers.forEach(other => {
                if (other !== header && other.getAttribute('aria-expanded') === 'true') setOpen(other, false);
            });
            setOpen(header, willOpen);
        });
    });

    window.addEventListener('resize', () => {
        document.querySelectorAll('.accordion-header[aria-expanded="true"]').forEach(h => {
            const content = document.getElementById(h.dataset.target);
            if (content) content.style.maxHeight = content.scrollHeight + 'px';
        });
    });
}

function initNav() {
    const links = document.querySelectorAll('.main-nav a[href^="#"]');
    const sections = [...links].map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
    const setActive = id => links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === `#${id}`));

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) setActive(entry.target.id);
        });
    }, { rootMargin: '-45% 0px -50% 0px' });

    sections.forEach(s => observer.observe(s));
    if (window.location.hash) setActive(window.location.hash.slice(1));
}

function initReveal() {
    const targets = document.querySelectorAll('.reveal');
    if (REDUCED_MOTION || !('IntersectionObserver' in window)) {
        targets.forEach(t => t.classList.add('in'));
        return;
    }
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('in');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    targets.forEach(t => observer.observe(t));
}

/* 이메일 주소 복사 버튼 (Clipboard API가 막히면 textarea 방식으로 재시도) */
async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
    }
}

function initCopyEmail() {
    document.querySelectorAll('.copy-email').forEach(btn => {
        const label = btn.querySelector('.copy-label');
        btn.addEventListener('click', async () => {
            label.textContent = (await copyText(btn.dataset.email)) ? '복사됨' : '복사 실패';
            btn.classList.add('copied');
            setTimeout(() => { label.textContent = '주소 복사'; btn.classList.remove('copied'); }, 1800);
        });
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initProgress();
    initStats();
    initTerminal();
    initTechList();
    initJobTags();
    initProjectMeta();
    initExperienceMeta();
    initAccordion();
    initNav();
    initReveal();
    initCopyEmail();
});
