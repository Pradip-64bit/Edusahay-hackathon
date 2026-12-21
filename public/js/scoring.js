// Offline fallback only. Main scoring is Python backend.pipeline (35+35+30).
(function () {
  function att(v){return v<65?35:v<75?20:v<85?10:0;}
  function marks(v){return v<40?35:v<55?20:v<70?10:0;}
  function assign(v){return v<50?30:v<70?18:v<85?8:0;}
  window.EduSahayBackend = {
    analyzeStudents: function (students) {
      var counts={Low:0,Moderate:0,High:0};
      var results=(students||[]).map(function(s){
        var a=Number(s.attendance),m=Number(s.marks),g=Number(s.assignments);
        var score=att(a)+marks(m)+assign(g);
        var category=score>=50?"High":score>=25?"Moderate":"Low"; counts[category]++;
        var reasons=[];
        if(a<85)reasons.push("Attendance needs improvement ("+a+"%)");
        if(m<70)reasons.push("Marks need improvement ("+m+")");
        if(g<85)reasons.push("Assignments incomplete ("+g+"% submitted)");
        if(!reasons.length)reasons.push("Performing well in all areas");
        var out={id:s.id||s.student_id,student_id:s.id||s.student_id,attendance:a,marks:m,assignments:g,
          score:score,category:category,breakdown:{attendance:att(a),marks:marks(m),assignments:assign(g)},
          reasons:reasons,ml_category:null,ml_confidence:null,
          suggested_action:category==="High"?"Assign a mentor and review progress weekly.":
            category==="Moderate"?"Schedule a mentoring check-in this week.":"Continue normal monitoring."};
        ["maths","science","hindi","english","marathi"].forEach(function(k){out[k]=s[k]==null?null:Number(s[k]);});
        return out;
      }).sort(function(x,y){return y.score-x.score;});
      return {results:results,summary:{totalStudents:results.length,counts:counts}};
    }
  };
})();
