  const sheets={
    catalog:['Find a skill for your task','A skill gives your AI a reusable set of instructions. Search by what you want to do or sort the list by installs.'],
    tips:['Try a better prompt','Describe your task, then add one technique. Copy the result into your AI assistant or see our test results below.'],
    coach:['Get a plan from Coach','Coach suggests tools and checks using local rules. No files leave this tab.'],
    shipping:['Does test-first guidance help?','We tested four approaches to the same shipping bug. Try the rules yourself.'],
    pdf:['Search a PDF','We compared two ways to find the answers to 12 questions in the same document.'],
    reading:['Check the sources','Read the published evidence and see where the guidance came from.']
  };
  const steps=[
    ['home','','','Skills →'],
    ['catalog','Pick a skill for the job','Open a name to see what it does. Look for “Measured” to find the skills we actually tested.','Build a prompt'],
    ['tips','Give your AI clearer instructions','Try a review loop. It asks the AI to check its own work and tells it when to stop.','Meet Coach'],
    ['coach','Check your plan with Coach','Enter a task to get a checklist. For a hands-on example, try the typo fix and undo it.','Finish tour']
  ];

  const progress=node('section',null,'walk-controls');
  progress.setAttribute('aria-label','Quick tour');progress.hidden=true;
  const back=button('walk-back','Back'),next=button('walk-next','Next'),meter=node('span');
  meter.setAttribute('role','status');
  progress.append(meter,back,next);
  const launcher=by('quick-tour'),key='level-up-welcome-v2';
  let step=-1,changing=false,active=q('[data-sheet]:not([hidden])').dataset.sheet;
  const onLab=()=>location.hash==='#research';
  function guideCopy(target,copy){
    const heading=q('h1',target);
    if(heading.firstChild?.nodeType===3&&heading.firstChild.data!==copy[0])heading.firstChild.data=copy[0];
    q('p',target).textContent=copy[1];
  }
  function paint(){
    const copy=sheets[active];

    guideCopy(intro,step>0?steps[step].slice(1):copy);
    by('research').dataset.current=active;
    const walking=step>=0;
    document.body.classList.toggle('first-visit',walking);
    launcher.textContent=walking?'Skip tour':'Quick tour';
    progress.hidden=!walking;
    if(walking){
      const target=step===0?home:intro;
      if(progress.parentNode!==target)target.append(progress);
      meter.textContent='Step '+(step+1)+' of '+steps.length;
      back.hidden=step===0;
      next.textContent=steps[step][3];
    }
    const top=q('header nav [href="#research"]');
    const tips=by('open-tips');
    tips.removeAttribute('aria-current');by('open-coach').removeAttribute('aria-current');
    if(onLab()){
      top.removeAttribute('aria-current');
      if(active==='coach')by('open-coach').setAttribute('aria-current','page');
      if(active==='tips')tips.setAttribute('aria-current','page');
      if(!['coach','tips'].includes(active))top.setAttribute('aria-current','page');
      document.title='Level Up — '+sheets[active][0];
    }
  }
