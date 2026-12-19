// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
angular.module('clinicDesk').factory('appointmentService', ['$http', function ($http) {
    var url = ClinicDesk.apiRoot + 'appointments';
    return {
        forDay: function (date) { return $http.get(url, { params: { date: date } }); },
        book: function (booking) { return $http.post(url, booking); },
        cancel: function (id) { return $http.post(url + '/' + id + '/cancel'); }
    };
}]);
