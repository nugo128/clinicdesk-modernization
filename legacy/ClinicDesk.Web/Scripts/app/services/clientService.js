// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
angular.module('clinicDesk').factory('clientService', ['$http', function ($http) {
    var url = ClinicDesk.apiRoot + 'clients';
    return {
        list: function (search) {
            return $http.get(url, { params: search ? { search: search } : {} });
        },
        get: function (id) { return $http.get(url + '/' + id); },
        create: function (client) { return $http.post(url, client); },
        update: function (client) { return $http.put(url + '/' + client.Id, client); }
    };
}]);
