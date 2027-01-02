const RANKINGS_DIR = './rankings';
const MANIFEST_FILE = 'index.json';
const LINK_ICON = './res/foreign.png';
const COLLECTION_QUERY_PARAM = 'c';
const YEAR_QUERY_PARAM = 'y';
const LEGACY_YEAR_QUERY_PARAM = 'year';
const DEFAULT_MARQUEE_SPEED = 0.13; // px per frame
const DEFAULT_TIER_COLOR = '#888888';
const MEDAL_COLORS = ['#ebb92a', '#a9b7cc', '#d97b3a']; // gold, silver, bronze
// Brand line above the title; the common yearly case uses this, standalone
// collections override it via the manifest's `kicker` field.
const DEFAULT_KICKER = 'Anime Year in Review';

let marqueeAnimationFrame = undefined;
let marqueeSpeed = DEFAULT_MARQUEE_SPEED;

// Populated from the manifest at boot. Ordering drives the collection dropdown.
let collections = [];

function getCollection(id) {
  return collections.find(collection => collection.id === id);
}

function isYearly(collection) {
  return collection && collection.type === 'yearly';
}

function resolvePath(collection, year) {
  const relative = collection.path.replace('{year}', `${year}`);
  return `${RANKINGS_DIR}/${relative}`;
}

// A slice is a year for yearly collections, or null for standalone lists.
function resolveSlice(collection, requestedYear) {
  if (!isYearly(collection)) {
    return null;
  }
  const year = parseInt(requestedYear);
  return collection.years.includes(year) ? year : collection.years[0];
}

document.addEventListener('DOMContentLoaded', () => {
  const video = document.getElementById('opening-video');
  // Videos play as soon as they open, so start quieter to be less jarring
  video.volume = 0.45;

  fetch(`${RANKINGS_DIR}/${MANIFEST_FILE}`, { cache: 'no-store' })
    .then(response => response.json())
    .then(manifest => {
      collections = manifest.collections;
      populateCollectionSelect();

      const initial = getInitialState();
      applyState(initial.collectionId, initial.year);
    });
});

// Resolve the starting collection + slice from the URL, honouring the legacy
// ?year= links that predate multi-collection support.
function getInitialState() {
  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get(COLLECTION_QUERY_PARAM);
  const collection = getCollection(requestedId) || collections[0];

  const requestedYear = params.get(YEAR_QUERY_PARAM) || params.get(LEGACY_YEAR_QUERY_PARAM);
  return { collectionId: collection.id, year: resolveSlice(collection, requestedYear) };
}

function populateCollectionSelect() {
  const select = document.getElementById('collection-select');
  select.innerHTML = '';
  collections.forEach(collection => {
    const option = document.createElement('option');
    option.value = collection.id;
    option.innerHTML = collection.label;
    select.appendChild(option);
  });
}

function populateYearSelect(collection) {
  const select = document.getElementById('year-select');
  select.innerHTML = '';

  if (!isYearly(collection)) {
    select.hidden = true;
    return;
  }

  collection.years.forEach(year => {
    const option = document.createElement('option');
    option.value = `${year}`;
    option.innerHTML = `${year}`;
    select.appendChild(option);
  });
  select.hidden = false;
}

function syncControls(collection, year) {
  document.getElementById('collection-select').value = collection.id;
  populateYearSelect(collection);
  if (isYearly(collection)) {
    document.getElementById('year-select').value = `${year}`;
  }
}

function updateUrl(collection, year) {
  const params = new URLSearchParams();
  params.set(COLLECTION_QUERY_PARAM, collection.id);
  if (isYearly(collection)) {
    params.set(YEAR_QUERY_PARAM, `${year}`);
  }
  history.replaceState(null, '', `?${params.toString()}`);
}

function applyState(collectionId, year) {
  const collection = getCollection(collectionId);
  if (!collection) {
    alert(`No rankings available for: ${collectionId}`);
    return;
  }

  const slice = resolveSlice(collection, year);
  syncControls(collection, slice);
  updateUrl(collection, slice);
  document.getElementById('brand-kicker').textContent = collection.kicker || DEFAULT_KICKER;

  fetch(resolvePath(collection, slice), { cache: 'no-store' })
    .then(response => response.json())
    .then(json => buildRankings(json));
}

function collectionSelected(selectObject) {
  applyState(selectObject.value, null);
}

function yearSelected(selectObject) {
  const collectionId = document.getElementById('collection-select').value;
  applyState(collectionId, parseInt(selectObject.value));
}

function stopMarquee() {
  marqueeSpeed = 0;
}

function resumeMarquee() {
  marqueeSpeed = DEFAULT_MARQUEE_SPEED;
}

function playVideo(url) {
  // Set the player source and show
  const modal = document.getElementById('modal');
  const video = document.getElementById('opening-video');
  const source = document.getElementById('video-source');
  
  source.setAttribute('src', url);
  video.load();
  
  // A modal dialog lets the browser handle Escape. Key listeners on the page miss it
  // while one of the player's built-in controls has focus.
  modal.showModal();

  // Browsers only route the spacebar and other playback keys to a focused player.
  video.focus();
  // Rejects when the browser blocks autoplay or the viewer closes the player before it
  // loads. The controls stay usable either way.
  video.play().catch(() => { });

  stopMarquee();
}

// Runs however the dialog closes, including by Escape.
function onModalClose() {
  document.getElementById('opening-video').pause();
  resumeMarquee();
}

function onModalClick(event) {
  // Browsers toggle playback on a click in the picture, so only the area around it closes.
  if (event.target.id !== 'opening-video') {
    document.getElementById('modal').close();
  }
}


function getRankingParentElement() {
  return document.getElementById('ranking');
}

function getAwardsParentElement() {
  return document.getElementById('awards');
}

function getAwardsContainerElement() {
  return document.getElementById('awards-container');
}

function getMarqueeTrackElement() {
  return document.getElementById('cover-marquee-track');
}

function getHonorableMentionsContainerElement() {
  return document.getElementById('honorable-mentions-container');
}

function getHonorableMentionsParentElement() {
  return document.getElementById('honorable-mentions');
}

function clearRankings() {
  const rankingParent = getRankingParentElement();
  rankingParent.innerHTML = '';

  const awardsParent = getAwardsParentElement();
  awardsParent.innerHTML = '';

  const honorableMentionsParent = getHonorableMentionsParentElement();
  honorableMentionsParent.innerHTML = '';
}

function clearMarquee() {
  if (marqueeAnimationFrame) {
    cancelAnimationFrame(marqueeAnimationFrame);
    marqueeAnimationFrame = undefined;
    const marqueeTrack = getMarqueeTrackElement();
    marqueeTrack.innerHTML = '';
    marqueeTrack.style.opacity = 0;
    marqueeTrack.classList.remove('animated-fade-in');
  }
}

function buildRankings(json) {
  clearMarquee();
  clearRankings();
  const rankingParent = getRankingParentElement();

  // Write out the tiers
  const tiers = json.tiers || [];
  const entries = json.entries;
  const ranking = json.ranking;
  const hasAwards = json.awards !== undefined;
  const awards = json.awards || [];

  rankingParent.classList.toggle('no-tiers', tiers.length === 0);


  let colors = [];
  let colorIndices = [];

  tiers.forEach(tierData => {
    let tier = document.createElement('p');

    tier.classList.add('tier');

    tier.innerHTML = tierData.label;
    tier.style.setProperty('--tier-color', tierData.color);
    tier.style.gridColumnStart = 1;
    tier.style.gridColumnEnd = 2;
    tier.style.gridRowStart = tierData.low;
    tier.style.gridRowEnd = tierData.high;

    rankingParent.appendChild(tier);

    // Store the colors to use for rank numbers
    colors.push(tierData.color);
    colorIndices.push(tierData.high);
  });



  // Write out the awards!
  const awardsParent = getAwardsParentElement();
  const awardsContainer = getAwardsContainerElement();
  awardsContainer.style.display = hasAwards ? '' : 'none';

  awards.forEach(award => {
    let container = document.createElement('div');
    container.classList.add('award-item');

    // Spin out the label
    let label = document.createElement('p');
    label.innerHTML = award.award;
    label.classList.add('award-title')

    let op = document.createElement('a');
    op.classList.add('award-op')
    let opening = entries[award.index]
    op.innerHTML = opening.name;

    if (opening.showURL.indexOf('youtu') >= 0) {
      op.onclick = () => window.open(opening.showURL, '_blank').focus();
    } else {
      op.onclick = () => playVideo(opening.link);
    }
    
    container.appendChild(label);
    container.appendChild(op);

    awardsParent.appendChild(container);
  });

  const coverImages = entries.map(entry => entry.coverImage).filter(url => url && url.length > 0);
  // Shuffle the images
  for (let i = coverImages.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [coverImages[i], coverImages[j]] = [coverImages[j], coverImages[i]];
  }

  // Construct cover marquee — skipped when entries carry no cover images.
  if (coverImages.length > 0) {
    const marqueeTrack = getMarqueeTrackElement();
    const slotWidth = 135; // px, 125 image + 10 gap

    // Figure out how many images we need to fill the screen + buffer
    const parentWidth = marqueeTrack.parentElement.clientWidth;
    const numImages = Math.ceil(parentWidth / slotWidth) + 2;

    const activeSlots = [];
    let headIndex = 0;
    let offset = 0; // Start fully onscreen

    // Initialize first set of images
    for (let i = 0; i < numImages; i++) {
      const imageContainer = document.createElement('div');
      imageContainer.classList.add('marquee-image-container');
      const img = document.createElement('img');
      img.setAttribute('src', coverImages[i % coverImages.length]);
      img.classList.add('marquee-image');
      imageContainer.appendChild(img);
      marqueeTrack.appendChild(imageContainer);
      activeSlots.push(imageContainer);
    }

    // Fade in the marquee
    marqueeTrack.classList.add('animated-fade-in');

    function updateMarquee() {
      offset -= marqueeSpeed;

      if (offset <= -slotWidth) {
        const firstSlot = activeSlots.shift();
        activeSlots.push(firstSlot);
        marqueeTrack.appendChild(firstSlot);
        // Reset track position to emulate infinite scroll
        offset += slotWidth;

        // Update content of the recycled image
        headIndex = (headIndex + 1) % coverImages.length;
        const nextImageIndex = (headIndex + numImages - 1) % coverImages.length;
        firstSlot.querySelector('img').setAttribute('src', coverImages[nextImageIndex]);
      }

      // Apply transform to marquee track
      marqueeTrack.style.transform = `translateX(${offset}px)`;
      marqueeAnimationFrame = requestAnimationFrame(updateMarquee);
    }

    marqueeAnimationFrame = requestAnimationFrame(updateMarquee);
  }


  colorIndices.push(1000000);

  colors.reverse()
  colorIndices.reverse();

  // Now we have to actually spit out the shows eh?

  const hasTiers = tiers.length > 0;
  let currentTierColor = colors.pop() || DEFAULT_TIER_COLOR;
  let nextColorIndex = colorIndices.pop() || 10000000;

  ranking.forEach((ID, rank) => {
    // Check for color update
    if (rank + 1 >= nextColorIndex) {
      currentTierColor = colors.pop() || DEFAULT_TIER_COLOR;
      nextColorIndex = colorIndices.pop() || 10000000;
    }

    let opening = entries[ID];

    let openingItem = document.createElement('div');
    openingItem.classList.add('ranking-item');
    // TODO: maybe need to set item style?

    // Add the rank
    let rankSpan = document.createElement('p');
    rankSpan.innerHTML = `${rank + 1}`;
    rankSpan.classList.add('rank-index');
    // Standalone (no-tier) rankings use gold/silver/bronze for the top 3
    // and leave the rest unstyled to blend with the list item background.
    if (hasTiers) {
      rankSpan.style.setProperty('--tier-color', currentTierColor);
    } else if (rank < MEDAL_COLORS.length) {
      rankSpan.classList.add('rank-index-medal');
      rankSpan.style.setProperty('--tier-color', MEDAL_COLORS[rank]);
    } else {
      rankSpan.classList.add('rank-index-plain');
    }

    openingItem.appendChild(rankSpan);

    // Add the OP detail
    let openingDetail = document.createElement('p');
    openingDetail.innerHTML = opening.name;
    if (opening.link.indexOf('youtu') >= 0) {
      openingDetail.onclick = () => window.open(opening.link, '_blank').focus();
    } else {
      openingDetail.onclick = () => playVideo(opening.link);
    }
    openingDetail.classList.add('op-title');

    openingItem.appendChild(openingDetail);


    // Add the show link icon
    let showLink = document.createElement('a');
    showLink.classList.add('show-link');
    showLink.setAttribute('href', opening.showURL || 'https://www.youtube.com/channel/UCO_aKKYxn4tvrqPjcTzZ6EQ');
    showLink.setAttribute('target', '_blank')

    let linkIcon = document.createElement('img');
    linkIcon.setAttribute('src', LINK_ICON);
    linkIcon.classList.add('link-icon');

    showLink.appendChild(linkIcon);

    openingItem.appendChild(showLink);

    // Finally add the parent
    rankingParent.appendChild(openingItem);
  });

  // Write out the honorable mentions, if any — an unordered, visually
  // compact list that sits below the main ranking.
  const honorableMentions = json.honorableMentions || [];
  const honorableMentionsContainer = getHonorableMentionsContainerElement();
  const honorableMentionsParent = getHonorableMentionsParentElement();
  honorableMentionsContainer.style.display = honorableMentions.length > 0 ? '' : 'none';

  honorableMentions.forEach(opening => {
    let mentionItem = document.createElement('div');
    mentionItem.classList.add('honorable-mention-item');

    let mentionDetail = document.createElement('p');
    mentionDetail.innerHTML = opening.name;
    if (opening.link.indexOf('youtu') >= 0) {
      mentionDetail.onclick = () => window.open(opening.link, '_blank').focus();
    } else {
      mentionDetail.onclick = () => playVideo(opening.link);
    }
    mentionDetail.classList.add('op-title');

    mentionItem.appendChild(mentionDetail);

    let showLink = document.createElement('a');
    showLink.classList.add('show-link');
    showLink.setAttribute('href', opening.showURL || 'https://www.youtube.com/channel/UCO_aKKYxn4tvrqPjcTzZ6EQ');
    showLink.setAttribute('target', '_blank');

    let linkIcon = document.createElement('img');
    linkIcon.setAttribute('src', LINK_ICON);
    linkIcon.classList.add('link-icon');

    showLink.appendChild(linkIcon);

    mentionItem.appendChild(showLink);

    honorableMentionsParent.appendChild(mentionItem);
  });
}




