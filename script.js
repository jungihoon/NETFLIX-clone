// TMDB API 설정
const API_KEY = 'e76a1579cee24bc15843c039325fe7d1';
const BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w300';

// DOM 요소
const moviesGrid = document.getElementById('movies-grid');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const loadingEl = document.getElementById('loading');
const errorEl = document.getElementById('error');
const modal = document.getElementById('movieModal');
const closeBtn = document.querySelector('.close');

// 상태 관리
let allMovies = [];
let currentPage = 1;

// 초기화
document.addEventListener('DOMContentLoaded', () => {
    setupClickToEnter();
    setupEventListeners();
});

// 클릭 진입 화면 설정
function setupClickToEnter() {
    const clickScreen = document.getElementById('click-to-enter');

    clickScreen.addEventListener('click', () => {
        // 클릭하면 진입 화면 페이드아웃
        clickScreen.classList.add('fade-out');

        setTimeout(() => {
            clickScreen.style.display = 'none';
            startNetflixIntro();
        }, 500);
    });
}

// 넷플릭스 인트로
function startNetflixIntro() {
    const intro = document.getElementById('netflix-intro');
    intro.style.display = 'flex';

    // 클릭 이후라 소리 바로 재생 가능
    playTaDumSound();

    // 3.2초 후 페이드아웃 시작
    setTimeout(() => {
        intro.classList.add('fade-out');

        setTimeout(() => {
            intro.style.display = 'none';
            document.querySelector('header.navbar').style.visibility = 'visible';
            document.querySelector('main.container').style.visibility = 'visible';
            fetchNowPlayingMovies();
        }, 1000);
    }, 3200);
}

// 넷플릭스 "타-덤" 사운드 재생
// 프로젝트 폴더에 netflix-sound.mp3 파일이 있으면 그걸 사용,
// 없으면 Web Audio API 폴백
function playTaDumSound() {
    const audio = new Audio('netflix-sound.mp3');
    audio.volume = 1.0;

    audio.play().catch(() => {
        playFallbackSound();
    });
}

function playFallbackSound() {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        const ctx = new AudioCtx();
        const now = ctx.currentTime;

        const createBassNote = (freq, startTime, peakGain, decayTime) => {
            const osc = ctx.createOscillator();
            const gainNode = ctx.createGain();
            const filter = ctx.createBiquadFilter();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, startTime);
            osc.frequency.exponentialRampToValueAtTime(freq * 0.45, startTime + decayTime);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(500, startTime);
            filter.frequency.exponentialRampToValueAtTime(100, startTime + decayTime);

            gainNode.gain.setValueAtTime(0.001, startTime);
            gainNode.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.025);
            gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + decayTime);

            osc.connect(filter);
            filter.connect(gainNode);
            gainNode.connect(ctx.destination);

            osc.start(startTime);
            osc.stop(startTime + decayTime + 0.1);
        };

        createBassNote(130, now + 0.1, 0.8, 0.4);
        createBassNote(260, now + 0.1, 0.3, 0.25);
        createBassNote(70, now + 0.55, 1.0, 2.0);
        createBassNote(140, now + 0.55, 0.35, 1.4);
        createBassNote(35, now + 0.55, 0.6, 2.2);

    } catch (e) {
        console.log('오디오 재생 실패:', e);
    }
}

// 이벤트 리스너 설정
function setupEventListeners() {
    const logoHome = document.getElementById('logoHome');
    logoHome.addEventListener('click', goHome);
    searchBtn.addEventListener('click', handleSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            handleSearch();
        }
    });
    closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });
}

// 홈으로 이동
function goHome() {
    searchInput.value = '';
    clearError();
    fetchNowPlayingMovies();
}

// 현재 상영 중인 영화 가져오기
async function fetchNowPlayingMovies() {
    try {
        showLoading();
        clearError();
        
        const response = await fetch(
            `${BASE_URL}/movie/top_rated?api_key=${API_KEY}&language=ko-KR&page=1`
        );
        
        if (!response.ok) {
            throw new Error('API 요청 실패');
        }
        
        const data = await response.json();
        allMovies = data.results;
        renderMovies(allMovies);
    } catch (error) {
        showError('영화 데이터를 불러오는 데 실패했습니다. 나중에 다시 시도해주세요.');
        console.error('에러:', error);
    } finally {
        hideLoading();
    }
}

// 영화 검색
async function handleSearch() {
    const query = searchInput.value.trim();
    
    if (!query) {
        fetchNowPlayingMovies();
        return;
    }
    
    try {
        showLoading();
        clearError();
        
        const response = await fetch(
            `${BASE_URL}/search/movie?api_key=${API_KEY}&language=ko-KR&query=${encodeURIComponent(query)}`
        );
        
        if (!response.ok) {
            throw new Error('검색 실패');
        }
        
        const data = await response.json();
        
        if (data.results.length === 0) {
            showError(`"${query}"에 대한 검색 결과가 없습니다.`);
            moviesGrid.innerHTML = '';
        } else {
            allMovies = data.results;
            renderMovies(allMovies);
        }
    } catch (error) {
        showError('검색 중 오류가 발생했습니다.');
        console.error('에러:', error);
    } finally {
        hideLoading();
    }
}

// 영화 렌더링
function renderMovies(movies) {
    moviesGrid.innerHTML = '';
    
    if (movies.length === 0) {
        moviesGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center;">영화가 없습니다.</p>';
        return;
    }
    
    movies.forEach(movie => {
        const movieCard = createMovieCard(movie);
        moviesGrid.appendChild(movieCard);
    });
}

// 영화 카드 생성
function createMovieCard(movie) {
    const card = document.createElement('div');
    card.className = 'movie-card';
    
    const posterPath = movie.poster_path
        ? `${IMAGE_BASE_URL}${movie.poster_path}`
        : 'https://via.placeholder.com/300x450?text=No+Image';
    
    const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
    
    card.innerHTML = `
        <img src="${posterPath}" alt="${movie.title}" class="movie-poster" onerror="this.src='https://via.placeholder.com/300x450?text=No+Image'">
        <div class="movie-hover-info">
            <div class="movie-title">${movie.title}</div>
            <div class="movie-rating">⭐ ${rating}</div>
        </div>
    `;
    
    card.addEventListener('click', () => openModal(movie));
    
    return card;
}

// 모달 열기
function openModal(movie) {
    document.getElementById('modalTitle').textContent = movie.title;
    document.getElementById('modalRating').textContent = movie.vote_average.toFixed(1);
    document.getElementById('modalRelease').textContent = movie.release_date || '정보 없음';
    document.getElementById('modalOverview').textContent = movie.overview || '설명이 없습니다.';
    
    const posterPath = movie.poster_path
        ? `${IMAGE_BASE_URL}${movie.poster_path}`
        : 'https://via.placeholder.com/300x450?text=No+Image';
    
    document.getElementById('modalPoster').src = posterPath;
    document.getElementById('modalPoster').onerror = function() {
        this.src = 'https://via.placeholder.com/300x450?text=No+Image';
    };
    
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
}

// 모달 닫기
function closeModal() {
    modal.classList.remove('show');
    document.body.style.overflow = 'auto';
}

// UI 상태 관리
function showLoading() {
    loadingEl.style.display = 'block';
    moviesGrid.innerHTML = '';
}

function hideLoading() {
    loadingEl.style.display = 'none';
}

function showError(message) {
    errorEl.textContent = message;
    errorEl.classList.add('show');
}

function clearError() {
    errorEl.classList.remove('show');
    errorEl.textContent = '';
}
